from django.conf import settings
from django.db import models
from django.utils.text import slugify
from .secrets_box import encrypt_json, decrypt_json


class Store(models.Model):
    owner = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="stores",
    )
    name = models.CharField(max_length=150)
    town = models.CharField(max_length=100)
    phone = models.CharField(max_length=20, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"{self.name} ({self.town})"

   


class Category(models.Model):
    name = models.CharField(max_length=100, unique=True)
    slug = models.SlugField(max_length=110, unique=True, blank=True)

    class Meta:
        verbose_name_plural = "categories"
        ordering = ["name"]

    def save(self, *args, **kwargs):
        if not self.slug:
            self.slug = slugify(self.name)
        super().save(*args, **kwargs)

    def __str__(self):
        return self.name


class Book(models.Model):
    isbn = models.CharField(max_length=13, unique=True)
    title = models.CharField(max_length=255)
    author = models.CharField(max_length=150)
    cover = models.ImageField(upload_to="covers/", null=True, blank=True)
    description = models.TextField(blank=True)
    genres = models.CharField(
    max_length=200, blank=True,
    help_text="Comma-separated, e.g. Classics, Fantasy, Horror",
)
    series = models.CharField(max_length=150, blank=True)
    asin = models.CharField("ASIN", max_length=10, blank=True)
    language = models.CharField(max_length=50, default="English")
    publication_date = models.DateField(null=True, blank=True)
    category = models.ForeignKey(
        Category,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="books",
    )

    def __str__(self):
        return f"{self.title} by {self.author}"


    isbn = models.CharField(max_length=13, unique=True)
    title = models.CharField(max_length=255)
    author = models.CharField(max_length=150)

    def __str__(self):
        return f"{self.title} by {self.author}"

class BookSuggestion(models.Model):
    PENDING = "pending"
    APPROVED = "approved"
    REJECTED = "rejected"
    STATUS_CHOICES = [
        (PENDING, "Pending"),
        (APPROVED, "Approved"),
        (REJECTED, "Rejected"),
    ]

    store_owner = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="book_suggestions",
    )
    title = models.CharField(max_length=255)
    author = models.CharField(max_length=150)
    isbn = models.CharField(max_length=13, blank=True)
    note = models.CharField(max_length=255, blank=True)
    status = models.CharField(max_length=10, choices=STATUS_CHOICES, default=PENDING)
    book = models.ForeignKey(
        Book, null=True, blank=True, on_delete=models.SET_NULL, related_name="suggestions"
    )
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"{self.title} by {self.author} ({self.status})"    


class Listing(models.Model):
    store = models.ForeignKey(Store, on_delete=models.CASCADE, related_name="listings")
    book = models.ForeignKey(Book, on_delete=models.CASCADE, related_name="listings")
    price = models.DecimalField(max_digits=10, decimal_places=2)
    stock = models.PositiveIntegerField(default=0)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=["store", "book"], name="one_listing_per_store_book"
            )
        ]

    def __str__(self):
        return f"{self.book.title} @ {self.store.name} - KES {self.price}"
class Order(models.Model):
    PENDING = "pending"
    CONFIRMED = "confirmed"
    READY = "ready"
    DELIVERED = "delivered"
    CANCELLED = "cancelled"
    AWAITING_PAYMENT = "awaiting_payment"
    STATUS_CHOICES = [
        (AWAITING_PAYMENT, "Awaiting Payment"),
        (PENDING, "Pending"),
        (CONFIRMED, "Confirmed"),
        (READY, "Ready"),
        (DELIVERED, "Delivered"),
        (CANCELLED, "Cancelled"),
    ]

    UNPAID = "unpaid"
    PAYMENT_PENDING = "pending"
    PAID = "paid"
    PAYMENT_FAILED = "failed"
    PAYMENT_STATUS_CHOICES = [
        (UNPAID, "Unpaid"),
        (PAYMENT_PENDING, "Waiting for payment"),
        (PAID, "Paid"),
        (PAYMENT_FAILED, "Failed"),
    ]

    customer = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="orders"
    )
    store = models.ForeignKey(Store, on_delete=models.PROTECT, related_name="orders")
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default=AWAITING_PAYMENT)
    shipping_fee = models.DecimalField(max_digits=8, decimal_places=2, default=0)
    total = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    payment_method = models.CharField(max_length=10, default="mpesa")
    payment_status = models.CharField(
        max_length=10, choices=PAYMENT_STATUS_CHOICES, default=UNPAID
    )
    mpesa_phone = models.CharField(max_length=12, blank=True)
    checkout_request_id = models.CharField(max_length=100, blank=True, db_index=True)
    mpesa_receipt = models.CharField(max_length=30, blank=True)
    payment_note = models.CharField(max_length=200, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"Order #{self.id} - {self.store.name} - {self.status}"
    PENDING = "pending"
    CONFIRMED = "confirmed"
    READY = "ready"
    DELIVERED = "delivered"
    CANCELLED = "cancelled"
    AWAITING_PAYMENT = "awaiting_payment"
    STATUS_CHOICES = [
        (AWAITING_PAYMENT, "Awaiting Payment"),
        (PENDING, "Pending"),
        (CONFIRMED, "Confirmed"),
        (READY, "Ready"),
        (DELIVERED, "Delivered"),
        (CANCELLED, "Cancelled"),
    ]

    UNPAID = "unpaid"
    PAID = "paid"
    PAYMENT_STATUS_CHOICES = [(UNPAID, "Unpaid"), (PAID, "Paid")]

    customer = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="orders"
    )
    store = models.ForeignKey(Store, on_delete=models.PROTECT, related_name="orders")
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default=AWAITING_PAYMENT)
    shipping_fee = models.DecimalField(max_digits=8, decimal_places=2, default=0)
    total = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    payment_method = models.CharField(max_length=10, default="mpesa")
    payment_status = models.CharField(
        max_length=10, choices=PAYMENT_STATUS_CHOICES, default=UNPAID
    )
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"Order #{self.id} - {self.store.name} - {self.status}"
    PENDING = "pending"
    CONFIRMED = "confirmed"
    READY = "ready"
    DELIVERED = "delivered"
    CANCELLED = "cancelled"
    AWAITING_PAYMENT = "awaiting_payment"
    STATUS_CHOICES = [
        (AWAITING_PAYMENT, "Awaiting Payment"),
        (PENDING, "Pending"),
        (CONFIRMED, "Confirmed"),
        (READY, "Ready"),
        (DELIVERED, "Delivered"),
        (CANCELLED, "Cancelled"),
    ]

    UNPAID = "unpaid"
    PAID = "paid"
    PAYMENT_STATUS_CHOICES = [(UNPAID, "Unpaid"), (PAID, "Paid")]

    customer = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="orders"
    )
    store = models.ForeignKey(Store, on_delete=models.PROTECT, related_name="orders")
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default=AWAITING_PAYMENT)
    shipping_fee = models.DecimalField(max_digits=8, decimal_places=2, default=0)
    total = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    payment_method = models.CharField(max_length=10, default="mpesa")
    payment_status = models.CharField(
        max_length=10, choices=PAYMENT_STATUS_CHOICES, default=UNPAID
    )
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"Order #{self.id} - {self.store.name} - {self.status}"
    PENDING = "pending"
    CONFIRMED = "confirmed"
    READY = "ready"
    DELIVERED = "delivered"
    CANCELLED = "cancelled"
    AWAITING_PAYMENT = "awaiting_payment"
    STATUS_CHOICES = [
        (AWAITING_PAYMENT, "Awaiting Payment"),
        (PENDING, "Pending"),
        (CONFIRMED, "Confirmed"),
        (READY, "Ready"),
        (DELIVERED, "Delivered"),
        (CANCELLED, "Cancelled"),
    ]

    customer = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="orders"
    )
    store = models.ForeignKey(Store, on_delete=models.PROTECT, related_name="orders")
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default=AWAITING_PAYMENT)
    total = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"Order #{self.id} - {self.store.name} - {self.status}"


class OrderItem(models.Model):
    order = models.ForeignKey(Order, on_delete=models.CASCADE, related_name="items")
    listing = models.ForeignKey(Listing, on_delete=models.PROTECT)
    quantity = models.PositiveIntegerField()
    unit_price = models.DecimalField(max_digits=10, decimal_places=2)

    def __str__(self):
        return f"{self.quantity} x {self.listing.book.title}"
    
class StorePaymentAccount(models.Model):
    PAYBILL = "paybill"
    TILL = "till"
    ACCOUNT_TYPES = [(PAYBILL, "Paybill"), (TILL, "Till number (Buy Goods)")]

    store = models.OneToOneField(Store, on_delete=models.CASCADE, related_name="payment_account")
    account_type = models.CharField(max_length=10, choices=ACCOUNT_TYPES, default=PAYBILL)
    shortcode = models.CharField(max_length=10, blank=True)  # paybill number, or a till's store number
    till_number = models.CharField(max_length=10, blank=True)  # tills only
    secrets = models.TextField(blank=True)  # encrypted: consumer key, consumer secret, passkey
    is_active = models.BooleanField(default=False)
    updated_at = models.DateTimeField(auto_now=True)

    def get_secrets(self):
        return decrypt_json(self.secrets)

    def set_secrets(self, **new):
        data = self.get_secrets()
        data.update({k: v for k, v in new.items() if v})
        self.secrets = encrypt_json(data)

    @property
    def is_configured(self):
        s = self.get_secrets()
        have_all = all(s.get(k) for k in ("consumer_key", "consumer_secret", "passkey"))
        if self.account_type == self.TILL:
            return bool(have_all and self.shortcode and self.till_number)
        return bool(have_all and self.shortcode)

    @property
    def party_b(self):
        return self.till_number if self.account_type == self.TILL else self.shortcode

    @property
    def transaction_type(self):
        return "CustomerBuyGoodsOnline" if self.account_type == self.TILL else "CustomerPayBillOnline"

    def __str__(self):
        return f"Payments for {self.store.name}"
# Create your models here.
