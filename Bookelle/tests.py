from django.contrib.auth import get_user_model
from django.test import override_settings
from rest_framework.test import APITestCase

from .models import Book, Listing, Order, Store

User = get_user_model()


@override_settings(DEBUG=True)
class OrderTests(APITestCase):
    def setUp(self):
        self.owner = User.objects.create_user("owner", password="pass12345!")
        self.customer = User.objects.create_user("buyer", password="pass12345!")
        self.store = Store.objects.create(owner=self.owner, name="Test Store", town="Nyeri")
        self.book = Book.objects.create(isbn="1111111111111", title="Test Book", author="Anon")
        self.listing = Listing.objects.create(
            store=self.store, book=self.book, price="500.00", stock=5
        )

    def order(self, quantity):
        return self.client.post(
            "/api/orders/",
            {"store": self.store.id, "items": [{"listing": self.listing.id, "quantity": quantity}]},
            format="json",
        )

    def place_and_pay(self, quantity):
        """Customer places an order and pays (fake payment). Returns the order id."""
        self.client.force_authenticate(self.customer)
        order_id = self.order(quantity).data["id"]
        self.client.post(f"/api/orders/{order_id}/fake-pay/")
        return order_id

    def test_order_reduces_stock(self):
        self.client.force_authenticate(self.customer)
        response = self.order(2)
        self.assertEqual(response.status_code, 201)
        self.listing.refresh_from_db()
        self.assertEqual(self.listing.stock, 3)

    def test_cannot_order_more_than_stock(self):
        self.client.force_authenticate(self.customer)
        response = self.order(99)
        self.assertEqual(response.status_code, 400)
        self.listing.refresh_from_db()
        self.assertEqual(self.listing.stock, 5)
        self.assertEqual(Order.objects.count(), 0)

    def test_must_be_logged_in_to_order(self):
        response = self.order(1)
        self.assertEqual(response.status_code, 401)

    def test_customer_cannot_use_owner_endpoints(self):
        self.client.force_authenticate(self.customer)
        response = self.client.get("/api/owner/listings/")
        self.assertEqual(response.status_code, 403)

    def test_new_order_awaits_payment(self):
        self.client.force_authenticate(self.customer)
        response = self.order(1)
        self.assertEqual(response.data["status"], "awaiting_payment")
        self.assertEqual(response.data["payment_status"], "unpaid")

    def test_owner_cannot_see_unpaid_orders(self):
        self.client.force_authenticate(self.customer)
        self.order(1)
        self.client.force_authenticate(self.owner)
        response = self.client.get("/api/owner/orders/")
        self.assertEqual(len(response.data), 0)

    def test_paid_order_reaches_owner(self):
        self.place_and_pay(1)
        self.client.force_authenticate(self.owner)
        response = self.client.get("/api/owner/orders/")
        self.assertEqual(len(response.data), 1)

    def test_cancel_restores_stock(self):
        order_id = self.place_and_pay(2)
        self.client.force_authenticate(self.owner)
        response = self.client.patch(
            f"/api/owner/orders/{order_id}/status/", {"status": "cancelled"}, format="json"
        )
        self.assertEqual(response.status_code, 200)
        self.listing.refresh_from_db()
        self.assertEqual(self.listing.stock, 5)