from django.urls import path
from . import api_views

urlpatterns = [
    path('me/',                             api_views.me,                        name='opp_me'),

    # Public discovery
    path('categories/',                     api_views.category_list,             name='opp_category_list'),
    path('postings/',                       api_views.posting_list,              name='opp_posting_list'),
    path('postings/<int:pk>/',              api_views.posting_detail,            name='opp_posting_detail'),
    path('postings/<int:pk>/apply/',        api_views.apply_to_posting,          name='opp_apply'),
    path('postings/<int:pk>/save/',         api_views.save_posting,              name='opp_save_posting'),
    path('postings/<int:pk>/unsave/',       api_views.unsave_posting,            name='opp_unsave_posting'),

    # Public organisations
    path('org-stats/',                         api_views.org_stats,                 name='opp_org_stats'),
    path('orgs/',                              api_views.org_list,                  name='opp_org_list'),
    path('orgs/<slug:slug>/',               api_views.org_detail,                name='opp_org_detail'),
    path('orgs/<slug:slug>/postings/',      api_views.org_postings,              name='opp_org_postings'),
    path('orgs/<slug:slug>/follow/',        api_views.follow_org,                name='opp_follow_org'),
    path('orgs/<slug:slug>/unfollow/',      api_views.unfollow_org,              name='opp_unfollow_org'),

    # My activity
    path('my-applications/',               api_views.my_applications,           name='opp_my_applications'),
    path('my-applications/<int:pk>/withdraw/', api_views.withdraw_application,  name='opp_withdraw'),
    path('saved/',                          api_views.saved_postings,            name='opp_saved'),

    # NGO management
    path('ngo/org/',                        api_views.my_org,                    name='opp_my_org'),
    path('ngo/org/create/',                 api_views.create_org,                name='opp_create_org'),
    path('ngo/org/update/',                 api_views.update_org,                name='opp_update_org'),
    path('ngo/postings/',                   api_views.ngo_postings,              name='opp_ngo_postings'),
    path('ngo/postings/create/',            api_views.ngo_create_posting,        name='opp_ngo_create_posting'),
    path('ngo/postings/<int:pk>/',          api_views.ngo_posting_detail,        name='opp_ngo_posting_detail'),
    path('ngo/postings/<int:pk>/fields/',   api_views.ngo_posting_fields,        name='opp_ngo_fields'),
    path('ngo/postings/<int:pk>/fields/<int:field_pk>/', api_views.ngo_posting_field_detail, name='opp_ngo_field_detail'),
    path('ngo/postings/<int:pk>/applications/', api_views.ngo_posting_applications, name='opp_ngo_applications'),
    path('ngo/applications/<int:app_pk>/status/', api_views.ngo_application_status, name='opp_ngo_app_status'),

    # Org application (join as organisation)
    path('org-apply/fields/',                      api_views.org_application_fields,         name='opp_org_apply_fields'),
    path('org-apply/submit/',                      api_views.org_application_submit,         name='opp_org_apply_submit'),
    path('org-apply/my/',                          api_views.my_org_application,             name='opp_my_org_application'),

    # Admin: org applications
    path('admin/org-apply/fields/',                api_views.admin_org_application_fields,       name='opp_admin_apply_fields'),
    path('admin/org-apply/fields/<int:pk>/',       api_views.admin_org_application_field_detail, name='opp_admin_apply_field_detail'),
    path('admin/org-apply/applications/',          api_views.admin_org_applications,             name='opp_admin_apply_list'),
    path('admin/org-apply/applications/<int:pk>/', api_views.admin_org_application_review,       name='opp_admin_apply_review'),

    # Org invite (account setup after approval)
    path('org-invite/<uuid:token>/',              api_views.org_invite_check,    name='opp_org_invite_check'),
    path('org-invite/<uuid:token>/complete/',     api_views.org_invite_complete, name='opp_org_invite_complete'),
]
