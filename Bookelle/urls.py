from django.urls import path, include
from rest_framework.routers import DefaultRouter
from rest_framework_simplejwt.views import TokenObtainPairView, TokenRefreshView

from . import views

router = DefaultRouter()
router.register("owner/listings", views.OwnerListingViewSet, basename="owner-listing")

urlpatterns = [
    path("books/search/", views.book_search, name="book-search"),
    path("auth/register/", views.RegisterView.as_view(), name="register"),
    path("auth/login/", TokenObtainPairView.as_view(), name="login"),
    path("auth/token/refresh/", TokenRefreshView.as_view(), name="token-refresh"),
    path("auth/me/", views.me, name="me"),
    path("", include(router.urls)),
    path("orders/", views.place_order, name="place-order"),
    path("orders/mine/", views.MyOrdersView.as_view(), name="my-orders"),
    path("owner/orders/", views.OwnerOrdersView.as_view(), name="owner-orders"),
    path("orders/<int:order_id>/fake-pay/", views.fake_pay, name="fake-pay"),
    path("owner/orders/<int:order_id>/status/", views.update_order_status, name="order-status"),
    path("books/", views.BookListView.as_view(), name="book-list"),
    path("books/suggest/", views.book_suggest, name="book-suggest"),
    path("categories/", views.category_list, name="category-list"),
    path("book-suggestions/", views.BookSuggestionView.as_view(), name="book-suggestions"),
    path("books/<int:book_id>/", views.book_detail, name="book-detail"),
    path("shipping/", views.shipping_info, name="shipping-info"),
    path("manage/summary/", views.manage_summary, name="manage-summary"),
    path("manage/books/", views.ManageBookListCreateView.as_view(), name="manage-books"),
    path("manage/books/<int:pk>/", views.ManageBookDetailView.as_view(), name="manage-book"),
    path("manage/categories/", views.ManageCategoryListCreateView.as_view(), name="manage-categories"),
    path("manage/categories/<int:pk>/", views.ManageCategoryDetailView.as_view(), name="manage-category"),
    path("manage/suggestions/", views.ManageSuggestionListView.as_view(), name="manage-suggestions"),
    path("manage/suggestions/<int:suggestion_id>/approve/", views.suggestion_approve, name="suggestion-approve"),
    path("manage/suggestions/<int:suggestion_id>/reject/", views.suggestion_reject, name="suggestion-reject"),
    
    
]