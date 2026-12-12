from decimal import Decimal

from django.db import transaction
from rest_framework import serializers

from .models import Bill, BillItem


class BillItemSerializer(serializers.ModelSerializer):
    line_total = serializers.DecimalField(max_digits=12, decimal_places=2, read_only=True)

    class Meta:
        model = BillItem
        fields = ["id", "description", "quantity", "unit_price", "line_total"]


class BillSerializer(serializers.ModelSerializer):
    items = BillItemSerializer(many=True)
    patient_name = serializers.CharField(source="patient.full_name", read_only=True)
    patient_code = serializers.CharField(source="patient.patient_id", read_only=True)
    status_display = serializers.CharField(source="get_status_display", read_only=True)
    balance = serializers.DecimalField(max_digits=12, decimal_places=2, read_only=True)
    total_amount = serializers.DecimalField(max_digits=12, decimal_places=2, read_only=True)
    status = serializers.CharField(read_only=True)
    doctor_name = serializers.SerializerMethodField()

    class Meta:
        model = Bill
        fields = [
            "id", "bill_number", "patient", "patient_name", "patient_code", "appointment", "doctor_name",
            "items", "total_amount", "amount_paid", "balance", "status", "status_display",
            "notes", "issued_date", "created_at", "updated_at",
        ]
        read_only_fields = ["bill_number", "issued_date", "created_at", "updated_at", "amount_paid"]
        extra_kwargs = {"appointment": {"required": False, "allow_null": True}}

    def get_doctor_name(self, obj):
        return obj.appointment.doctor.full_name if obj.appointment else None

    def validate_items(self, items):
        if not items:
            raise serializers.ValidationError("Add at least one charge to the bill.")
        for item in items:
            if item["unit_price"] < 0:
                raise serializers.ValidationError("Charges cannot be negative.")
        return items

    def validate(self, data):
        inst = self.instance
        patient = data.get("patient", getattr(inst, "patient", None))
        appt = data.get("appointment")
        if appt:
            if appt.patient_id != patient.pk:
                raise serializers.ValidationError({"appointment": "This appointment belongs to a different patient."})
            existing = appt.bills.exclude(pk=inst.pk) if inst else appt.bills.all()
            if existing.exists():
                raise serializers.ValidationError({"appointment": "A bill already exists for this appointment."})
        if inst is not None and "items" in data:
            new_total = sum((i["quantity"] * i["unit_price"] for i in data["items"]), Decimal("0"))
            if inst.amount_paid > new_total:
                raise serializers.ValidationError(
                    {"items": f"The new total ({new_total}) is lower than the amount already paid ({inst.amount_paid})."}
                )
        return data

    @transaction.atomic
    def create(self, validated):
        items = validated.pop("items")
        bill = Bill.objects.create(**validated)
        BillItem.objects.bulk_create([BillItem(bill=bill, **i) for i in items])
        bill.recalculate()
        bill.save()
        return bill

    @transaction.atomic
    def update(self, instance, validated):
        items = validated.pop("items", None)
        instance = super().update(instance, validated)
        if items is not None:
            instance.items.all().delete()
            BillItem.objects.bulk_create([BillItem(bill=instance, **i) for i in items])
        instance.recalculate()
        instance.save()
        return instance
