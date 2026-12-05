from django.contrib import admin
from .models import Store, Book, Listing, Order, OrderItem
from .models import Category
admin.site.register(Category)



@admin.register(Store)
class StoreAdmin(admin.ModelAdmin):
    list_display = ("name", "town", "owner", "phone")
    search_fields = ("name", "town")
    def get_queryset(self, request):
        qs = super().get_queryset(request)
        if request.user.is_superuser:
            return qs
        return qs.filter(owner=request.user)


@admin.register(Book)
class BookAdmin(admin.ModelAdmin):
    list_display = ("title", "author", "isbn")
    search_fields = ("title", "author", "isbn")


@admin.register(Listing)
class ListingAdmin(admin.ModelAdmin):
    list_display = ("book", "store", "price", "stock")
    list_filter = ("store",)
    search_fields = ("book__title", "store__name")
    
    def get_queryset(self, request):
        qs = super().get_queryset(request)
        if request.user.is_superuser:
            return qs
        return qs.filter(store__owner=request.user)

    def formfield_for_foreignkey(self, db_field, request, **kwargs):
        if db_field.name == "store" and not request.user.is_superuser:
            kwargs["queryset"] = Store.objects.filter(owner=request.user)
        return super().formfield_for_foreignkey(db_field, request, **kwargs)

class OrderItemInline(admin.TabularInline):
    model = OrderItem
    extra = 0


@admin.register(Order)
class OrderAdmin(admin.ModelAdmin):
    list_display = ("id", "customer", "store", "status", "total", "created_at")
    list_filter = ("status", "store")
    inlines = [OrderItemInline]

   



# Register your models here.




