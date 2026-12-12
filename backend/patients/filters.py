import django_filters

from .models import Patient


class PatientFilter(django_filters.FilterSet):
    registered_from = django_filters.DateFilter(field_name="created_at", lookup_expr="date__gte")
    registered_to = django_filters.DateFilter(field_name="created_at", lookup_expr="date__lte")

    class Meta:
        model = Patient
        fields = ["gender", "blood_group", "registered_from", "registered_to"]
