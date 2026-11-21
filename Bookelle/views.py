from django.db.models import Q
from rest_framework import generics, permissions, viewsets
from rest_framework.decorators import api_view, permission_classes
from rest_framework.response import Response

from .models import Book, Listing
from .serializers import (
    BookSearchSerializer,
    OwnerListingSerializer,
    RegisterSerializer,
    UserSerializer,
)

@api_view(["GET"])
def book_search(request):
    query = request.query_params.get("q", "").strip()
    town = request.query_params.get("town", "").strip()

    books = Book.objects.filter(listings__stock__gt=0)

    if query:
        books = books.filter(
            Q(title__icontains=query)
            | Q(author__icontains=query)
            | Q(isbn__icontains=query)
        )
    if town:
        books = books.filter(listings__store__town__iexact=town)

    books = books.distinct().prefetch_related("listings__store")
    return Response(BookSearchSerializer(books, many=True).data)

class RegisterView(generics.CreateAPIView):
    serializer_class = RegisterSerializer
    permission_classes = [permissions.AllowAny]


@api_view(["GET"])
@permission_classes([permissions.IsAuthenticated])
def me(request):
    return Response(UserSerializer(request.user).data)


class IsStoreOwner(permissions.BasePermission):
    def has_permission(self, request, view):
        return request.user.is_authenticated and request.user.stores.exists()


class OwnerListingViewSet(viewsets.ModelViewSet):
    serializer_class = OwnerListingSerializer
    permission_classes = [IsStoreOwner]

    def get_queryset(self):
        return Listing.objects.filter(store__owner=self.request.user).select_related("store", "book")
# Create your views here.
