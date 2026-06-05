from django.contrib.auth.models import Group, Permission
from django.core.management.base import BaseCommand


ROLE_PERMISSIONS = {
    "Jyoo Admins": [
        "add_user",
        "change_user",
        "delete_user",
        "view_user",
        "add_group",
        "change_group",
        "delete_group",
        "view_group",
        "add_lesson",
        "change_lesson",
        "delete_lesson",
        "view_lesson",
        "add_question",
        "change_question",
        "delete_question",
        "view_question",
        "add_practicegame",
        "change_practicegame",
        "delete_practicegame",
        "view_practicegame",
        "add_practicepair",
        "change_practicepair",
        "delete_practicepair",
        "view_practicepair",
        "add_gameruleconfig",
        "change_gameruleconfig",
        "delete_gameruleconfig",
        "view_gameruleconfig",
        "add_aiproviderconfig",
        "change_aiproviderconfig",
        "delete_aiproviderconfig",
        "view_aiproviderconfig",
        "view_usergamestate",
        "change_usergamestate",
        "view_lessonprogress",
        "view_otprequest",
        "view_friendrequest",
        "view_friendship",
    ],
    "Content Managers": [
        "add_lesson",
        "change_lesson",
        "view_lesson",
        "add_question",
        "change_question",
        "view_question",
        "add_practicegame",
        "change_practicegame",
        "view_practicegame",
        "add_practicepair",
        "change_practicepair",
        "view_practicepair",
    ],
    "Support": [
        "view_user",
        "change_user",
        "view_usergamestate",
        "view_lessonprogress",
        "view_otprequest",
        "view_friendrequest",
        "view_friendship",
    ],
    "AI Operators": [
        "add_aiproviderconfig",
        "change_aiproviderconfig",
        "view_aiproviderconfig",
    ],
    "Game Designers": [
        "add_gameruleconfig",
        "change_gameruleconfig",
        "view_gameruleconfig",
        "view_usergamestate",
        "view_lessonprogress",
    ],
    "Analysts": [
        "view_user",
        "view_lesson",
        "view_question",
        "view_practicegame",
        "view_usergamestate",
        "view_lessonprogress",
        "view_friendrequest",
        "view_friendship",
    ],
}


class Command(BaseCommand):
    help = "Create default Jyoo management console RBAC groups using Django permissions."

    def handle(self, *args, **options):
        permission_map = {permission.codename: permission for permission in Permission.objects.select_related("content_type")}
        for group_name, codenames in ROLE_PERMISSIONS.items():
            group, _ = Group.objects.get_or_create(name=group_name)
            permissions = [permission_map[codename] for codename in codenames if codename in permission_map]
            group.permissions.set(permissions)
            self.stdout.write(self.style.SUCCESS(f"{group_name}: {len(permissions)} permissions"))
