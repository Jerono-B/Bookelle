from django.contrib import admin
from .models import Category, Store, Book, Listing, Order, OrderItem, BookSuggestion, StorePaymentAccount




@admin.register(Category)
class CategoryAdmin(admin.ModelAdmin):
    list_display = ("name", "slug")
    search_fields = ("name",)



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
    list_display = ("title", "author", "isbn", "category")
    list_editable = ("category",)
    list_filter = ("category",)
    search_fields = ("title", "author", "isbn")
    def has_add_permission(self, request):
        return request.user.is_superuser

    def has_change_permission(self, request, obj=None):
        return request.user.is_superuser

    def has_delete_permission(self, request, obj=None):
        return request.user.is_superuser
    def has_view_permission(self, request, obj=None):
        return request.user.is_active and request.user.is_staff


@admin.register(Listing)
class ListingAdmin(admin.ModelAdmin):
    list_display = ("book", "store", "price", "stock")
    list_filter = ("store",)
    search_fields = ("book__title", "store__name")
    autocomplete_fields = ("book",)
    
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
class PendingByDefaultFilter(admin.SimpleListFilter):
    title = "status"
    parameter_name = "status"

    def lookups(self, request, model_admin):
        return [
            ("pending", "Pending"),
            ("approved", "Approved"),
            ("rejected", "Rejected"),
            ("all", "All"),
        ]

    def choices(self, changelist):
        for lookup, title in self.lookup_choices:
            yield {
                "selected": self.value() == lookup
                or (self.value() is None and lookup == "pending"),
                "query_string": changelist.get_query_string({self.parameter_name: lookup}),
                "display": title,
            }

    def queryset(self, request, queryset):
        value = self.value() or "pending"
        if value == "all":
            return queryset
        return queryset.filter(status=value)

@admin.register(BookSuggestion)
class BookSuggestionAdmin(admin.ModelAdmin):
    list_display = ("title", "author", "isbn", "store_owner", "status", "created_at")
    list_filter = (PendingByDefaultFilter,)
    search_fields = ("title", "author", "isbn")
    readonly_fields = ("book",)
    actions = ["approve", "reject"]

    def has_module_permission(self, request):
        return request.user.is_superuser

    @admin.action(description="Approve and add to the catalogue")
    def approve(self, request, queryset):
        added = 0
        skipped = 0
        for s in queryset.filter(status=BookSuggestion.PENDING):
            if not s.isbn:
                skipped += 1
                continue
            book, created = Book.objects.get_or_create(
                isbn=s.isbn,
                defaults={"title": s.title, "author": s.author},
            )
            s.book = book
            s.status = BookSuggestion.APPROVED
            s.save()
            added += 1
        self.message_user(request, f"{added} approved.")
        if skipped:
            self.message_user(
                request,
                f"{skipped} skipped because they have no ISBN. Open each one, add the ISBN and approve again.",
                level="warning",
            )

    @admin.action(description="Reject")
    def reject(self, request, queryset):
        queryset.filter(status=BookSuggestion.PENDING).update(status=BookSuggestion.REJECTED)
   

@admin.register(StorePaymentAccount)
class StorePaymentAccountAdmin(admin.ModelAdmin):
    list_display = ("store", "account_type", "shortcode", "is_active", "updated_at")
    list_filter = ("account_type", "is_active")
    search_fields = ("store__name", "shortcode")

# Register your models here.




