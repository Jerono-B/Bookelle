from django.db.models import Q
from rest_framework.decorators import api_view
from rest_framework.response import Response

from .models import Book
from .serializers import BookSearchSerializer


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

# Create your views here.
