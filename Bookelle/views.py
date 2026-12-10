from django.db.models import Q
from rest_framework import generics, permissions, viewsets
from rest_framework.decorators import api_view, permission_classes
from rest_framework.response import Response
from django.db import transaction
from rest_framework import status
from django.conf import settings

from .models import Book,BookSuggestion, Category,  Listing, Order, OrderItem, Store
from .serializers import (
    BookSearchSerializer,
    BookSerializer,
    CategorySerializer,
    BookSuggestionSerializer,
    OrderCreateSerializer,
    OrderSerializer,
   OwnerListingSerializer,
    RegisterSerializer,
    UserSerializer,
    OrderStatusSerializer,
    BookDetailSerializer,
    AdminBookSerializer,
    AdminCategorySerializer,
    AdminSuggestionSerializer
)

@api_view(["GET"])
def book_search(request):
    query = request.query_params.get("q", "").strip()
    town = request.query_params.get("town", "").strip()
    category = request.query_params.get("category", "").strip()

    books = Book.objects.filter(listings__stock__gt=0)

    if query:
        books = books.filter(
            Q(title__icontains=query)
            | Q(author__icontains=query)
            | Q(isbn__icontains=query)
        )
    
    if town:
        books = books.filter(listings__store__town__iexact=town)
    if category:
        books = books.filter(category__slug=category)

    books = books.distinct().select_related("category").prefetch_related("listings__store")
    return Response(BookSearchSerializer(books, many=True, context={"request": request}).data)
class RegisterView(generics.CreateAPIView):
    serializer_class = RegisterSerializer
    permission_classes = [permissions.AllowAny]

@api_view(["GET"])
def book_detail(request, book_id):
    try:
        book = (
            Book.objects.select_related("category")
            .prefetch_related("listings__store")
            .get(id=book_id)
        )
    except Book.DoesNotExist:
        return Response({"detail": "Book not found."}, status=status.HTTP_404_NOT_FOUND)
    return Response(BookDetailSerializer(book, context={"request": request}).data)

@api_view(["GET"])
@permission_classes([permissions.IsAuthenticated])
def me(request):
    return Response(UserSerializer(request.user).data)


class IsStoreOwner(permissions.BasePermission):
    def has_permission(self, request, view):
        return request.user.is_authenticated and request.user.stores.exists()

class BookSuggestionView(generics.ListCreateAPIView):
    serializer_class = BookSuggestionSerializer
    permission_classes = [IsStoreOwner]

    def get_queryset(self):
        return BookSuggestion.objects.filter(
            store_owner=self.request.user
        ).order_by("-created_at")

    def perform_create(self, serializer):
        serializer.save(store_owner=self.request.user)    


class OwnerListingViewSet(viewsets.ModelViewSet):
    serializer_class = OwnerListingSerializer
    permission_classes = [IsStoreOwner]

    def get_queryset(self):
        return Listing.objects.filter(store__owner=self.request.user).select_related("store", "book")
class OrderError(Exception):
    pass

@api_view(["POST"])
@permission_classes([permissions.IsAuthenticated])
def place_order(request):
    serializer = OrderCreateSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    data = serializer.validated_data

    try:
        store = Store.objects.get(id=data["store"])
    except Store.DoesNotExist:
        return Response({"detail": "Store not found."}, status=status.HTTP_404_NOT_FOUND)

    try:
        with transaction.atomic():
            order = Order.objects.create(customer=request.user, store=store)
            total = 0

            for item in data["items"]:
                try:
                    listing = Listing.objects.select_for_update().get(
                        id=item["listing"], store=store
                    )
                except Listing.DoesNotExist:
                    raise OrderError(f"Listing {item['listing']} is not sold by this store.")

                if listing.stock < item["quantity"]:
                    raise OrderError(
                        f"Not enough stock for {listing.book.title}. Only {listing.stock} left."
                    )

                listing.stock -= item["quantity"]
                listing.save()
                OrderItem.objects.create(
                    order=order,
                    listing=listing,
                    quantity=item["quantity"],
                    unit_price=listing.price,
                )
                total += listing.price * item["quantity"]
            order.shipping_fee = settings.SHIPPING_FEE
            order.total = total + order.shipping_fee
            order.save()
    except OrderError as e:
        return Response({"detail": str(e)}, status=status.HTTP_400_BAD_REQUEST)

    return Response(OrderSerializer(order).data, status=status.HTTP_201_CREATED)

class MyOrdersView(generics.ListAPIView):
    serializer_class = OrderSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        return (
            Order.objects.filter(customer=self.request.user)
            .select_related("store")
            .prefetch_related("items__listing__book")
            .order_by("-created_at")
        )

class OwnerOrdersView(generics.ListAPIView):
    serializer_class = OrderSerializer
    permission_classes = [IsStoreOwner]

    def get_queryset(self):
        return (
            Order.objects.filter(store__owner=self.request.user, payment_status=Order.PAID)
            .select_related("store")
            .prefetch_related("items__listing__book")
            .order_by("-created_at")

        )


@api_view(["PATCH"])
@permission_classes([IsStoreOwner])
def update_order_status(request, order_id):
    try:
        order = Order.objects.get(id=order_id, store__owner=request.user, payment_status=Order.PAID)
    except Order.DoesNotExist:
        return Response({"detail": "Order not found."}, status=status.HTTP_404_NOT_FOUND)

    serializer = OrderStatusSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    new_status = serializer.validated_data["status"]

    if order.status in (Order.CANCELLED, Order.DELIVERED):
        return Response(
            {"detail": f"A {order.status} order can't be changed."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    with transaction.atomic():
        if new_status == Order.CANCELLED:
            for item in order.items.select_related("listing"):
                listing = Listing.objects.select_for_update().get(id=item.listing_id)
                listing.stock += item.quantity
                listing.save()
        order.status = new_status
        order.save()

    return Response(OrderSerializer(order).data)  


class BookListView(generics.ListAPIView):
    serializer_class = BookSerializer
    permission_classes = [IsStoreOwner]

    def get_queryset(self):
        books = Book.objects.all().order_by("title")
        query = self.request.query_params.get("q", "").strip()
        if query:
            books = books.filter(
                Q(title__icontains=query)
                | Q(author__icontains=query)
                | Q(isbn__icontains=query)
            )
        return books

@api_view(["POST"])
@permission_classes([permissions.IsAuthenticated])
def fake_pay(request, order_id):
    if not settings.DEBUG:
        return Response({"detail": "Not available."}, status=status.HTTP_404_NOT_FOUND)
    try:
        order = Order.objects.get(id=order_id, customer=request.user)
    except Order.DoesNotExist:
        return Response({"detail": "Order not found."}, status=status.HTTP_404_NOT_FOUND)
    if order.status != Order.AWAITING_PAYMENT:
        return Response({"detail": "This order isn't awaiting payment."},
                        status=status.HTTP_400_BAD_REQUEST)
    order.payment_status = Order.PAID
    order.status = Order.CONFIRMED
    order.save()
    return Response(OrderSerializer(order).data)
@api_view(["GET"])
def book_suggest(request):
    query = request.query_params.get("q", "").strip()
    if len(query) < 2:
        return Response([])
    books = (
        Book.objects.filter(listings__stock__gt=0, title__icontains=query)
        .distinct()
        .order_by("title")[:8]
    )
    return Response([{"id": b.id, "title": b.title, "author": b.author} for b in books])
@api_view(["GET"])
def category_list(request):
    # Only categories that have at least one book in stock, so customers never click into an empty page
    categories = Category.objects.filter(books__listings__stock__gt=0).distinct()
    return Response(CategorySerializer(categories, many=True).data)

@api_view(["GET"])
def shipping_info(request):
    return Response({"fee": settings.SHIPPING_FEE})

class IsSiteAdmin(permissions.BasePermission):
    def has_permission(self, request, view):
        return bool(
            request.user and request.user.is_authenticated and request.user.is_superuser
        )


@api_view(["GET"])
@permission_classes([IsSiteAdmin])
def manage_summary(request):
    return Response({
        "pending_suggestions": BookSuggestion.objects.filter(status=BookSuggestion.PENDING).count(),
        "books": Book.objects.count(),
        "uncategorised_books": Book.objects.filter(category__isnull=True).count(),
        "categories": Category.objects.count(),
        "stores": Store.objects.count(),
    })


class ManageBookListCreateView(generics.ListCreateAPIView):
    serializer_class = AdminBookSerializer
    permission_classes = [IsSiteAdmin]

    def get_queryset(self):
        books = Book.objects.select_related("category").order_by("-id")
        q = self.request.query_params.get("q", "").strip()
        if q:
            books = books.filter(
                Q(title__icontains=q) | Q(author__icontains=q) | Q(isbn__icontains=q)
            )
        if self.request.query_params.get("uncategorised"):
            books = books.filter(category__isnull=True)
        return books[:60]  # newest 60; search to find others


class ManageBookDetailView(generics.RetrieveUpdateAPIView):
    serializer_class = AdminBookSerializer
    permission_classes = [IsSiteAdmin]
    queryset = Book.objects.select_related("category")


class ManageCategoryListCreateView(generics.ListCreateAPIView):
    serializer_class = AdminCategorySerializer
    permission_classes = [IsSiteAdmin]
    queryset = Category.objects.all()


class ManageCategoryDetailView(generics.RetrieveUpdateAPIView):
    serializer_class = AdminCategorySerializer
    permission_classes = [IsSiteAdmin]
    queryset = Category.objects.all()


class ManageSuggestionListView(generics.ListAPIView):
    serializer_class = AdminSuggestionSerializer
    permission_classes = [IsSiteAdmin]

    def get_queryset(self):
        qs = (
            BookSuggestion.objects.select_related("store_owner")
            .prefetch_related("store_owner__stores")
            .order_by("-created_at")
        )
        wanted = self.request.query_params.get("status", "").strip()
        if wanted:
            qs = qs.filter(status=wanted)
        return qs


@api_view(["POST"])
@permission_classes([IsSiteAdmin])
def suggestion_approve(request, suggestion_id):
    try:
        s = BookSuggestion.objects.get(id=suggestion_id)
    except BookSuggestion.DoesNotExist:
        return Response({"detail": "Suggestion not found."}, status=status.HTTP_404_NOT_FOUND)
    if s.status != BookSuggestion.PENDING:
        return Response({"detail": "This suggestion was already handled."}, status=status.HTTP_400_BAD_REQUEST)

    isbn = str(request.data.get("isbn") or s.isbn).replace("-", "").replace(" ", "")
    if not isbn.isdigit() or len(isbn) not in (10, 13):
        return Response({"detail": "Enter a valid 10 or 13 digit ISBN."}, status=status.HTTP_400_BAD_REQUEST)

    category = None
    category_id = request.data.get("category")
    if category_id:
        category = Category.objects.filter(id=category_id).first()
        if category is None:
            return Response({"detail": "That category does not exist."}, status=status.HTTP_400_BAD_REQUEST)

    book, _ = Book.objects.get_or_create(
        isbn=isbn,
        defaults={"title": s.title, "author": s.author, "category": category},
    )
    s.isbn = isbn
    s.book = book
    s.status = BookSuggestion.APPROVED
    s.save()
    return Response(AdminSuggestionSerializer(s).data)


@api_view(["POST"])
@permission_classes([IsSiteAdmin])
def suggestion_reject(request, suggestion_id):
    try:
        s = BookSuggestion.objects.get(id=suggestion_id)
    except BookSuggestion.DoesNotExist:
        return Response({"detail": "Suggestion not found."}, status=status.HTTP_404_NOT_FOUND)
    if s.status != BookSuggestion.PENDING:
        return Response({"detail": "This suggestion was already handled."}, status=status.HTTP_400_BAD_REQUEST)
    s.status = BookSuggestion.REJECTED
    s.save()
    return Response(AdminSuggestionSerializer(s).data)
# Create your views here.
