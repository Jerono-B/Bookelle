from django.contrib.auth import get_user_model
from django.contrib.auth.password_validation import validate_password
from rest_framework import serializers
from django.utils.text import slugify
from .models import Book, BookSuggestion, Category, Listing, Store, Order, OrderItem

User = get_user_model()

class AdminBookSerializer(serializers.ModelSerializer):
    isbn = serializers.CharField(max_length=20)
    category_name = serializers.CharField(source="category.name", read_only=True, default=None)

    class Meta:
        model = Book
        fields = (
            "id", "isbn", "title", "author", "cover", "description", "genres",
            "series", "asin", "language", "publication_date", "category", "category_name",
        )

    def validate_isbn(self, value):
        cleaned = value.replace("-", "").replace(" ", "")
        if not cleaned.isdigit() or len(cleaned) not in (10, 13):
            raise serializers.ValidationError("ISBN must be 10 or 13 digits.")
        others = Book.objects.filter(isbn=cleaned)
        if self.instance:
            others = others.exclude(pk=self.instance.pk)
        if others.exists():
            raise serializers.ValidationError("A book with this ISBN already exists.")
        return cleaned


class AdminCategorySerializer(serializers.ModelSerializer):
    book_count = serializers.IntegerField(source="books.count", read_only=True)

    class Meta:
        model = Category
        fields = ("id", "name", "slug", "book_count")
        read_only_fields = ("slug",)

    def validate_name(self, value):
        others = Category.objects.filter(slug=slugify(value))
        if self.instance:
            others = others.exclude(pk=self.instance.pk)
        if others.exists():
            raise serializers.ValidationError("A category with a very similar name already exists.")
        return value


class AdminSuggestionSerializer(serializers.ModelSerializer):
    owner = serializers.CharField(source="store_owner.username", read_only=True)
    stores = serializers.SerializerMethodField()

    class Meta:
        model = BookSuggestion
        fields = ("id", "title", "author", "isbn", "note", "status", "owner", "stores", "created_at")

    def get_stores(self, suggestion):
        return [s.name for s in suggestion.store_owner.stores.all()]


class CategorySerializer(serializers.ModelSerializer):
    class Meta:
        model = Category
        fields = ("id", "name", "slug")
class StoreListingSerializer(serializers.ModelSerializer):
    store_id = serializers.IntegerField(source="store.id")
    store_name = serializers.CharField(source="store.name")
    town = serializers.CharField(source="store.town")

    class Meta:
        model = Listing
        fields = ("id", "store_id", "store_name", "town", "price", "stock")

class BookSuggestionSerializer(serializers.ModelSerializer):
    class Meta:
        model = BookSuggestion
        fields = ("id", "title", "author", "isbn", "note", "status", "created_at")
        read_only_fields = ("status", "created_at")

    def validate_isbn(self, value):
        cleaned = value.replace("-", "").replace(" ", "")
        if not cleaned:
            return ""
        if not cleaned.isdigit() or len(cleaned) not in (10, 13):
            raise serializers.ValidationError("ISBN must be 10 or 13 digits.")
        if Book.objects.filter(isbn=cleaned).exists():
            raise serializers.ValidationError(
                "This book is already in the catalogue. Search for it and add your listing."
            )
        return cleaned        


class BookSearchSerializer(serializers.ModelSerializer):
    stores = serializers.SerializerMethodField()
    category = serializers.SlugRelatedField(slug_field="slug", read_only=True)

    class Meta:
        model = Book
        fields = ("id", "isbn", "title", "cover", "author", "category", "stores")

    def get_stores(self, book):
        listings = [l for l in book.listings.all() if l.stock > 0]
        listings.sort(key=lambda l: l.price)
        return StoreListingSerializer(listings, many=True).data
    
class BookDetailSerializer(BookSearchSerializer):
    class Meta(BookSearchSerializer.Meta):
        fields = BookSearchSerializer.Meta.fields + (
            "description", "genres", "series", "asin", "language", "publication_date",
        )

class RegisterSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, validators=[validate_password])

    class Meta:
        model = User
        fields = ("id", "username", "email", "password")

    def create(self, validated_data):
        return User.objects.create_user(**validated_data)


class UserSerializer(serializers.ModelSerializer):
    is_store_owner = serializers.SerializerMethodField()
    is_admin = serializers.SerializerMethodField()
    stores = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = ("id", "username", "email", "is_store_owner", "is_admin", "stores")

    def get_is_store_owner(self, user):
        return user.stores.exists()

    def get_is_admin(self, user):
        return user.is_superuser

    def get_stores(self, user):
        return [{"id": s.id, "name": s.name, "town": s.town} for s in user.stores.all()]

class OwnerListingSerializer(serializers.ModelSerializer):
    book_title = serializers.CharField(source="book.title", read_only=True)
    store_name = serializers.CharField(source="store.name", read_only=True)

    class Meta:
        model = Listing
        fields = ("id", "store", "store_name", "book", "book_title", "price", "stock")

    def get_fields(self):
        fields = super().get_fields()
        request = self.context.get("request")
        if request and request.user.is_authenticated:
            fields["store"].queryset = Store.objects.filter(owner=request.user)
        return fields

    def validate_store(self, store):
        if store.owner != self.context["request"].user:
            raise serializers.ValidationError("You can only add listings to your own store.")
        return store

class OrderItemInputSerializer(serializers.Serializer):
    listing = serializers.IntegerField()
    quantity = serializers.IntegerField(min_value=1)


class OrderCreateSerializer(serializers.Serializer):
    store = serializers.IntegerField()
    items = OrderItemInputSerializer(many=True, allow_empty=False)


class OrderItemSerializer(serializers.ModelSerializer):
    book_title = serializers.CharField(source="listing.book.title", read_only=True)

    class Meta:
        model = OrderItem
        fields = ("id", "listing", "book_title", "quantity", "unit_price")


class OrderSerializer(serializers.ModelSerializer):
    store_name = serializers.CharField(source="store.name", read_only=True)
    items = OrderItemSerializer(many=True, read_only=True)

    class Meta:
        model = Order
        fields = ("id", "store", "store_name", "status", "payment_method",
          "payment_status", "mpesa_phone", "mpesa_receipt", "payment_note", "shipping_fee", "total", "created_at", "items")
class OrderStatusSerializer(serializers.ModelSerializer):
    class Meta:
        model = Order
        fields = ("status",)    

class BookSerializer(serializers.ModelSerializer):
    class Meta:
        model = Book
        fields = ("id", "isbn", "title", "author")

    def validate_isbn(self, value):
        cleaned = value.replace("-", "").replace(" ", "")
        if not cleaned.isdigit() or len(cleaned) not in (10, 13):
            raise serializers.ValidationError("ISBN must be 10 or 13 digits.")
        return cleaned  