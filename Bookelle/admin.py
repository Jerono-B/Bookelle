from django.contrib import admin
from .models import Store, Book, Listing


@admin.register(Store)
class StoreAdmin(admin.ModelAdmin):
    list_display = ("name", "town", "owner", "phone")
    search_fields = ("name", "town")


@admin.register(Book)
class BookAdmin(admin.ModelAdmin):
    list_display = ("title", "author", "isbn")
    search_fields = ("title", "author", "isbn")


@admin.register(Listing)
class ListingAdmin(admin.ModelAdmin):
    list_display = ("book", "store", "price", "stock")
    list_filter = ("store",)
    search_fields = ("book__title", "store__name")

# Register your models here.
