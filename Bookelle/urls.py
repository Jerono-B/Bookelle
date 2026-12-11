from django.urls import include, path
from rest_framework.routers import DefaultRouter
from rest_framework_simplejwt.views import TokenObtainPairView, TokenRefreshView

from . import views

router = DefaultRouter()
router.register("owner/listings", views.OwnerListingViewSet, basename="owner-listing")

urlpatterns = [
    path("auth/register/", views.RegisterView.as_view(), name="register"),
    path("auth/login/", TokenObtainPairView.as_view(), name="login"),
    path("auth/token/refresh/", TokenRefreshView.as_view(), name="token-refresh"),
    path("auth/me/", views.me, name="me"),
    path("books/search/", views.book_search, name="book-search"),
    path("books/suggest/", views.book_suggest, name="book-suggest"),
    path("books/<int:book_id>/", views.book_detail, name="book-detail"),
    path("categories/", views.category_list, name="category-list"),
    path("shipping/", views.shipping_info, name="shipping-info"),
    path("orders/", views.place_order, name="place-order"),
    path("orders/mine/", views.MyOrdersView.as_view(), name="my-orders"),
    path("orders/<int:pk>/", views.OrderDetailView.as_view(), name="order-detail"),
    path("orders/<int:order_id>/mpesa-pay/", views.mpesa_pay, name="mpesa-pay"),
    path("orders/<int:order_id>/fake-pay/", views.fake_pay, name="fake-pay"),
    path("mpesa/callback/", views.mpesa_callback, name="mpesa-callback"),
    path("", include(router.urls)),
    path("books/", views.BookListView.as_view(), name="book-list"),
    path("owner/orders/", views.OwnerOrdersView.as_view(), name="owner-orders"),
    path("owner/orders/<int:order_id>/status/", views.update_order_status, name="order-status"),
    path("book-suggestions/", views.BookSuggestionView.as_view(), name="book-suggestions"),
    path("manage/summary/", views.manage_summary, name="manage-summary"),
    path("manage/books/", views.ManageBookListCreateView.as_view(), name="manage-books"),
    path("manage/books/<int:pk>/", views.ManageBookDetailView.as_view(), name="manage-book"),
    path("manage/categories/", views.ManageCategoryListCreateView.as_view(), name="manage-categories"),
    path("manage/categories/<int:pk>/", views.ManageCategoryDetailView.as_view(), name="manage-category"),
    path("manage/suggestions/", views.ManageSuggestionListView.as_view(), name="manage-suggestions"),
    path("manage/suggestions/<int:suggestion_id>/approve/", views.suggestion_approve, name="suggestion-approve"),
    path("manage/suggestions/<int:suggestion_id>/reject/", views.suggestion_reject, name="suggestion-reject"),
    path("manage/stores/", views.manage_stores, name="manage-stores"),
    path("manage/stores/<int:store_id>/payment/", views.manage_store_payment, name="manage-store-payment"),
    path("manage/stores/<int:store_id>/payment/test/", views.manage_store_payment_test, name="manage-store-payment-test"),
]