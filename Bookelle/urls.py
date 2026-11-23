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
]