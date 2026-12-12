from rest_framework.pagination import PageNumberPagination


class StandardPagination(PageNumberPagination):
    """10 items per page by default. The client may ask for ?page_size=100 (max 200),
    which the React dropdowns use to load full lists of doctors / patients."""

    page_size = 10
    page_size_query_param = "page_size"
    max_page_size = 200
