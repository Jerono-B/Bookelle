from rest_framework import serializers
from .models import Book, Listing


class StoreListingSerializer(serializers.ModelSerializer):
    store_id = serializers.IntegerField(source="store.id")
    store_name = serializers.CharField(source="store.name")
    town = serializers.CharField(source="store.town")

    class Meta:
        model = Listing
        fields = ("id", "store_id", "store_name", "town", "price", "stock")


class BookSearchSerializer(serializers.ModelSerializer):
    stores = serializers.SerializerMethodField()

    class Meta:
        model = Book
        fields = ("id", "isbn", "title", "author", "stores")

    def get_stores(self, book):
        listings = [l for l in book.listings.all() if l.stock > 0]
        listings.sort(key=lambda l: l.price)
        return StoreListingSerializer(listings, many=True).data