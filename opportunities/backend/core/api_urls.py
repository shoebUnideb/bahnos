from django.urls import path
from . import api_views

urlpatterns = [
    path('me/', api_views.me, name='api_me'),
    path('health/', api_views.health_check, name='api_health'),

    # Admin
    path('admin/audit-log/',                              api_views.admin_audit_log,            name='api_admin_audit_log'),
    path('admin/platform-settings/',                      api_views.admin_platform_settings,    name='api_admin_platform_settings'),
    path('admin/stats/',                                  api_views.admin_stats,                name='api_admin_stats'),
    path('admin/system-status/',                          api_views.admin_system_status,        name='api_admin_system_status'),
    path('admin/profiles/<int:user_id>/',                 api_views.admin_user_profile,         name='api_admin_user_profile'),
    path('admin/conversations/<int:user_id>/',            api_views.admin_user_conversations,   name='api_admin_user_conversations'),
    path('admin/messages/<int:user1_id>/<int:user2_id>/', api_views.admin_message_thread_view,  name='api_admin_message_thread'),

    # Profiles
    path('user/profile/',         api_views.user_profile_me,   name='api_user_profile'),
    path('organisation/profile/', api_views.org_profile_me,    name='api_org_profile'),

    # Messages
    path('messages/',                           api_views.message_thread,         name='api_message_thread'),
    path('messages/send/',                      api_views.message_send,           name='api_message_send'),
    path('messages/inbox/',                     api_views.message_inbox,          name='api_message_inbox'),
    path('messages/conversations/',             api_views.message_conversations,  name='api_message_conversations'),
    path('messages/thread/<int:user_id>/',      api_views.message_clear_thread,   name='api_message_clear_thread'),
    path('messages/<int:mid>/',                 api_views.message_detail,         name='api_message_detail'),
    path('messages/<int:mid>/react/',           api_views.message_react,          name='api_message_react'),
    path('messages/<int:mid>/star/',            api_views.message_star,           name='api_message_star'),
    path('messages/<int:mid>/forward/',         api_views.message_forward,        name='api_message_forward'),

    # Marketplace
    path('marketplace/', api_views.marketplace_users, name='api_marketplace'),

    # Notifications
    path('notifications/',            api_views.notifications_list,         name='api_notifications'),
    path('notifications/read/',       api_views.notifications_mark_read,    name='api_notifications_read'),
    path('notifications/clear/',      api_views.notifications_clear,        name='api_notifications_clear'),
    path('notifications/<int:pk>/',   api_views.notification_delete,        name='api_notification_delete'),

    # Contact Requests
    path('contact-requests/',          api_views.contact_requests,          name='api_contact_requests'),
    path('contact-requests/<int:pk>/', api_views.contact_request_detail,    name='api_contact_request_detail'),

    # Blocks
    path('blocks/',          api_views.blocks,       name='api_blocks'),
    path('blocks/<int:pk>/', api_views.block_detail, name='api_block_detail'),

    # Feed
    path('feed/',                                   api_views.feed_list,           name='api_feed_list'),
    path('feed/<int:pk>/',                          api_views.feed_detail,         name='api_feed_detail'),
    path('feed/<int:pk>/react/',                    api_views.post_react,          name='api_post_react'),
    path('feed/<int:pk>/comments/',                 api_views.post_comments_list,  name='api_post_comments'),
    path('feed/<int:pk>/comments/<int:cid>/',       api_views.post_comment_detail, name='api_post_comment_detail'),
    path('feed/<int:pk>/pin/',                      api_views.post_pin,            name='api_post_pin'),
    path('feed/<int:pk>/hide/',                     api_views.post_hide,           name='api_post_hide'),
    path('feed/<int:pk>/flag/',                     api_views.post_flag,           name='api_post_flag'),

    # Opportunity post actions
    path('feed/<int:pk>/opp-fields/',                api_views.opp_fields,              name='api_opp_fields'),
    path('feed/<int:pk>/opp-fields/<int:fid>/',      api_views.opp_field_detail,        name='api_opp_field_detail'),
    path('feed/<int:pk>/apply/',                     api_views.opp_apply,               name='api_opp_apply'),
    path('feed/<int:pk>/applications/',              api_views.opp_applications,        name='api_opp_applications'),
    path('feed/<int:pk>/applications/<int:app_pk>/', api_views.opp_application_status,  name='api_opp_app_status'),
    path('feed/<int:pk>/my-application/',            api_views.my_opp_application,      name='api_my_opp_application'),

    # Bookmarks
    path('bookmarks/',              api_views.bookmark_list,  name='api_bookmark_list'),
    path('feed/<int:pk>/bookmark/', api_views.post_bookmark,  name='api_post_bookmark'),
    path('feed/activity/',          api_views.feed_activity,  name='api_feed_activity'),

    # Profile views
    path('profile-views/me/',             api_views.my_profile_views,    name='api_my_profile_views'),
    path('profile-views/<int:user_id>/',  api_views.record_profile_view, name='api_record_profile_view'),

    # Public profile
    path('profiles/<int:user_id>/', api_views.public_profile, name='api_public_profile'),

    # Global search
    path('search/', api_views.global_search, name='api_global_search'),
]
