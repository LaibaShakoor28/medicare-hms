from django.core.management.base import BaseCommand

from notifications.services import generate_reminders


class Command(BaseCommand):
    help = "Create in-app reminders for confirmed appointments starting within 24 hours."

    def handle(self, *args, **options):
        count = generate_reminders()
        self.stdout.write(self.style.SUCCESS(f"{count} reminder(s) created."))
