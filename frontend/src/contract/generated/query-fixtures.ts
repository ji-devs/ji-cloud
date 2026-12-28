// Generated, do not edit. Regenerate with `task contract:generate`.
// Source of truth: shared/rust (see documentation/docs/frontend/contract.md).

import type { Endpoints } from "./endpoints";

/** Query-string goldens: the old client's serde_qs 0.8.5 encoding of `value`. */
export const queryFixtures = {
  "additional_resource.GetDraft": {
    value: {
      "jigId": "00000000-0000-4000-8000-000000000001"
    } satisfies Endpoints["additional_resource.GetDraft"]["req"],
    query: "jigId=00000000-0000-4000-8000-000000000001",
    backend: "decodes",
  },
  "additional_resource.GetLive": {
    value: {
      "playlistId": "00000000-0000-4000-8000-000000000002"
    } satisfies Endpoints["additional_resource.GetLive"]["req"],
    query: "playlistId=00000000-0000-4000-8000-000000000002",
    backend: "decodes",
  },
  "admin.AdminUserExport": {
    value: {
      "blocked": false,
      "date_filter_type": "onlynew",
      "from_date": "2024-05-01T12:30:00Z",
      "to_date": null
    } satisfies Endpoints["admin.AdminUserExport"]["req"],
    query: "date_filter_type=onlynew&from_date=2024-05-01T12%3A30%3A00Z&blocked=false",
    backend: "decodes",
  },
  "admin.SearchSchools": {
    value: {
      "page": 2,
      "page_limit": 25,
      "q": "hillel",
      "verified": true
    } satisfies Endpoints["admin.SearchSchools"]["req"],
    query: "q=hillel&verified=true&page=2&page_limit=25",
    backend: "decodes",
  },
  "category.Get": {
    value: {
      "ids": "00000000-0000-4000-8000-0000000000c1,00000000-0000-4000-8000-0000000000c2",
      "scope": "Descendants"
    } satisfies Endpoints["category.Get"]["req"],
    query: "ids=00000000-0000-4000-8000-0000000000c1%2C00000000-0000-4000-8000-0000000000c2&scope=Descendants",
    backend: "decodes",
  },
  "circle.Browse": {
    value: {
      "creatorId": "me",
      "orderBy": "memberCount",
      "page": 1,
      "pageLimit": 10,
      "users": "00000000-0000-4000-8000-00000000000e"
    } satisfies Endpoints["circle.Browse"]["req"],
    query: "creatorId=me&users=00000000-0000-4000-8000-00000000000e&page=1&pageLimit=10&orderBy=memberCount",
    backend: "decodes",
  },
  "circle.BrowseMembers": {
    value: {
      "admin": true
    } satisfies Endpoints["circle.BrowseMembers"]["req"],
    query: "admin=true",
    backend: "decodes",
  },
  "circle.Search": {
    value: {
      "creatorId": "me",
      "creatorName": "Ana",
      "page": 0,
      "pageLimit": 5,
      "q": "teachers"
    } satisfies Endpoints["circle.Search"]["req"],
    query: "q=teachers&page=0&creatorId=me&creatorName=Ana&pageLimit=5",
    backend: "decodes",
  },
  "course.Browse": {
    value: {
      "authorId": "me",
      "blocked": false,
      "draftOrLive": "draft",
      "isPublished": true,
      "orderBy": "playCount",
      "page": 1,
      "pageLimit": 20,
      "privacyLevel": "public,unlisted",
      "resourceTypes": "00000000-0000-4000-8000-000000000070"
    } satisfies Endpoints["course.Browse"]["req"],
    query: "isPublished=true&authorId=me&page=1&draftOrLive=draft&privacyLevel=public%2Cunlisted&blocked=false&pageLimit=20&resourceTypes=00000000-0000-4000-8000-000000000070&orderBy=playCount",
    backend: "decodes",
  },
  "course.Search": {
    value: {
      "categories": "00000000-0000-4000-8000-0000000000c1,00000000-0000-4000-8000-0000000000c2",
      "language": "he",
      "page": 2,
      "privacyLevel": "public",
      "q": "aleph"
    } satisfies Endpoints["course.Search"]["req"],
    query: "q=aleph&page=2&language=he&privacyLevel=public&categories=00000000-0000-4000-8000-0000000000c1%2C00000000-0000-4000-8000-0000000000c2",
    backend: "decodes",
  },
  "image.Browse": {
    value: {
      "isPublished": true,
      "page": 3,
      "pageLimit": 50,
      "size": "Sticker"
    } satisfies Endpoints["image.Browse"]["req"],
    query: "isPublished=true&size=Sticker&page=3&pageLimit=50",
    backend: "decodes",
  },
  "image.Search": {
    value: {
      "affiliations": "00000000-0000-4000-8000-000000000072",
      "ageRanges": "00000000-0000-4000-8000-000000000071",
      "isPremium": false,
      "q": "cat",
      "size": "Canvas",
      "styles": "00000000-0000-4000-8000-000000000051",
      "tags": "3,7"
    } satisfies Endpoints["image.Search"]["req"],
    query: "q=cat&size=Canvas&styles=00000000-0000-4000-8000-000000000051&ageRanges=00000000-0000-4000-8000-000000000071&affiliations=00000000-0000-4000-8000-000000000072&tags=3%2C7&isPremium=false",
    backend: "decodes",
  },
  "image.recent.List": {
    value: {
      "limit": 12,
      "used_as": "Background"
    } satisfies Endpoints["image.recent.List"]["req"],
    query: "limit=12&used_as=Background",
    backend: "decodes",
  },
  "agent.ListJigs": {
    value: {
      "page": 1,
      "q": "Noah & co"
    } satisfies Endpoints["agent.ListJigs"]["req"],
    query: "q=Noah+%26+co&page=1",
    backend: "decodes",
  },
  "agent.SearchImages": {
    value: {
      "page": 1,
      "q": "red apple"
    } satisfies Endpoints["agent.SearchImages"]["req"],
    query: "q=red+apple&page=1",
    backend: "decodes",
  },
  "agent.ListOwnImages": {
    value: {
      "after": "00000000-0000-0000-0000-000000000000",
      "q": "red apple"
    } satisfies Endpoints["agent.ListOwnImages"]["req"],
    query: "q=red+apple&after=00000000-0000-0000-0000-000000000000",
    backend: "decodes",
  },
  "agent.ReadSourceFile": {
    value: {
      "path": "src/a & b.md"
    } satisfies Endpoints["agent.ReadSourceFile"]["req"],
    query: "path=src%2Fa+%26+b.md",
    backend: "decodes",
  },
  "html_package.AdminList": {
    value: {
      "page": 1,
      "status": "rejected"
    } satisfies Endpoints["html_package.AdminList"]["req"],
    query: "status=rejected&page=1",
    backend: "decodes",
  },
  "image.user.List": {
    value: {
      "after": "00000000-0000-0000-0000-000000000000",
      "kind": "UserProfile",
      "q": "red apple"
    } satisfies Endpoints["image.user.List"]["req"],
    query: "kind=UserProfile&q=red+apple&after=00000000-0000-0000-0000-000000000000",
    backend: "decodes",
  },
  "image.ai_edit.ListSessions": {
    value: {
      "sourceImageId": "00000000-0000-4000-8000-00000000001a"
    } satisfies Endpoints["image.ai_edit.ListSessions"]["req"],
    query: "sourceImageId=00000000-0000-4000-8000-00000000001a",
    backend: "decodes",
  },
  "image.generate.ListGenerated": {
    value: {
      "q": "כלב & cat"
    } satisfies Endpoints["image.generate.ListGenerated"]["req"],
    query: "q=%D7%9B%D7%9C%D7%91+%26+cat",
    backend: "decodes",
  },
  "jig.Browse": {
    value: {
      "authorId": "me",
      "blocked": false,
      "builtWithAiCreator": true,
      "draftOrLive": "live",
      "isPublished": true,
      "orderBy": "publishedAt",
      "page": 1,
      "pageLimit": 20,
      "privacyLevel": "public,unlisted",
      "resourceTypes": "00000000-0000-4000-8000-000000000070,00000000-0000-4000-8000-000000000071"
    } satisfies Endpoints["jig.Browse"]["req"],
    query: "isPublished=true&authorId=me&page=1&draftOrLive=live&privacyLevel=public%2Cunlisted&blocked=false&pageLimit=20&resourceTypes=00000000-0000-4000-8000-000000000070%2C00000000-0000-4000-8000-000000000071&orderBy=publishedAt&builtWithAiCreator=true",
    backend: "decodes",
  },
  "jig.ListLiked": {
    value: {
      "page": 1,
      "pageLimit": 12
    } satisfies Endpoints["jig.ListLiked"]["req"],
    query: "page=1&pageLimit=12",
    backend: "decodes",
  },
  "jig.ListPlayed": {
    value: {
      "page": 0,
      "pageLimit": 6
    } satisfies Endpoints["jig.ListPlayed"]["req"],
    query: "page=0&pageLimit=6",
    backend: "decodes",
  },
  "jig.Search": {
    value: {
      "affiliations": "00000000-0000-4000-8000-000000000072",
      "ageRanges": "00000000-0000-4000-8000-000000000071",
      "authorId": "00000000-0000-4000-8000-00000000000e",
      "categories": "00000000-0000-4000-8000-0000000000c1",
      "isRated": true,
      "language": "en",
      "page": 1,
      "privacyLevel": "public",
      "q": "shabbat & friends"
    } satisfies Endpoints["jig.Search"]["req"],
    query: "q=shabbat+%26+friends&page=1&language=en&ageRanges=00000000-0000-4000-8000-000000000071&affiliations=00000000-0000-4000-8000-000000000072&categories=00000000-0000-4000-8000-0000000000c1&authorId=00000000-0000-4000-8000-00000000000e&privacyLevel=public&isRated=true",
    backend: "decodes",
  },
  "jig.codes.JigCodeList": {
    value: {
      "jigId": "00000000-0000-4000-8000-000000000001"
    } satisfies Endpoints["jig.codes.JigCodeList"]["req"],
    query: "jigId=00000000-0000-4000-8000-000000000001",
    backend: "decodes",
  },
  "locale.entry.List": {
    value: {
      "bundles": "00000000-0000-4000-8000-0000000000b1,00000000-0000-4000-8000-0000000000b2",
      "groupBy": "bundle"
    } satisfies Endpoints["locale.entry.List"]["req"],
    query: "bundles=00000000-0000-4000-8000-0000000000b1%2C00000000-0000-4000-8000-0000000000b2&groupBy=bundle",
    backend: "decodes",
  },
  "playlist.Browse": {
    value: {
      "authorId": "me",
      "draftOrLive": "draft",
      "orderBy": "createdAt",
      "privacyLevel": "private",
      "resourceTypes": "00000000-0000-4000-8000-000000000070"
    } satisfies Endpoints["playlist.Browse"]["req"],
    query: "authorId=me&draftOrLive=draft&privacyLevel=private&resourceTypes=00000000-0000-4000-8000-000000000070&orderBy=createdAt",
    backend: "decodes",
  },
  "playlist.ListLiked": {
    value: {
      "page": 2
    } satisfies Endpoints["playlist.ListLiked"]["req"],
    query: "page=2",
    backend: "decodes",
  },
  "playlist.Search": {
    value: {
      "categories": "00000000-0000-4000-8000-0000000000c1",
      "items": "00000000-0000-4000-8000-000000000001,00000000-0000-4000-8000-000000000002",
      "privacyLevel": "public",
      "q": "holidays"
    } satisfies Endpoints["playlist.Search"]["req"],
    query: "q=holidays&privacyLevel=public&categories=00000000-0000-4000-8000-0000000000c1&items=00000000-0000-4000-8000-000000000001%2C00000000-0000-4000-8000-000000000002",
    backend: "decodes",
  },
  "resource.Browse": {
    value: {
      "authorId": "me",
      "isPublished": false,
      "orderBy": "createdAt"
    } satisfies Endpoints["resource.Browse"]["req"],
    query: "isPublished=false&authorId=me&orderBy=createdAt",
    backend: "decodes",
  },
  "resource.ListLiked": {
    value: {
      "pageLimit": 30
    } satisfies Endpoints["resource.ListLiked"]["req"],
    query: "pageLimit=30",
    backend: "decodes",
  },
  "resource.Search": {
    value: {
      "blocked": false,
      "privacyLevel": "public,unlisted",
      "q": "worksheet",
      "resourceTypes": "00000000-0000-4000-8000-000000000070"
    } satisfies Endpoints["resource.Search"]["req"],
    query: "q=worksheet&resourceTypes=00000000-0000-4000-8000-000000000070&privacyLevel=public%2Cunlisted&blocked=false",
    backend: "decodes",
  },
  "search.WebImageSearch": {
    value: {
      "imageType": "clipart",
      "q": "sun"
    } satisfies Endpoints["search.WebImageSearch"]["req"],
    query: "q=sun&imageType=clipart",
    backend: "decodes",
  },
  "student.LibraryPictures": {
    value: {
      "page": 2,
      "q": "כלב & cat"
    } satisfies Endpoints["student.LibraryPictures"]["req"],
    query: "q=%D7%9B%D7%9C%D7%91+%26+cat&page=2",
    backend: "decodes",
  },
  "tracing_alphabet.List": {
    value: {
      "include_hidden": true
    } satisfies Endpoints["tracing_alphabet.List"]["req"],
    query: "include_hidden=true",
    backend: "decodes",
  },
  "user.Browse": {
    value: {
      "badge": "jiTeam",
      "blocked": true,
      "page": 1,
      "pageLimit": 10,
      "userId": "00000000-0000-4000-8000-00000000000e"
    } satisfies Endpoints["user.Browse"]["req"],
    query: "userId=00000000-0000-4000-8000-00000000000e&page=1&pageLimit=10&badge=jiTeam&blocked=true",
    backend: "decodes",
  },
  "user.SearchUser": {
    value: {
      "flagged": true,
      "page": 0,
      "pageLimit": 10,
      "q": "ana"
    } satisfies Endpoints["user.SearchUser"]["req"],
    query: "q=ana&page=0&pageLimit=10&flagged=true",
    backend: "decodes",
  },
  "user.UserLookup": {
    value: {
      "name": "ana"
    } satisfies Endpoints["user.UserLookup"]["req"],
    query: "name=ana",
    backend: "decodes",
  },
  "user.public_user.BrowseFollowers": {
    value: {
      "page": 1,
      "pageLimit": 10
    } satisfies Endpoints["user.public_user.BrowseFollowers"]["req"],
    query: "page=1&pageLimit=10",
    backend: "decodes",
  },
  "user.public_user.BrowseFollowing": {
    value: {
      "page": 1,
      "pageLimit": 10
    } satisfies Endpoints["user.public_user.BrowseFollowing"]["req"],
    query: "page=1&pageLimit=10",
    backend: "decodes",
  },
  "user.public_user.BrowsePublicUser": {
    value: {
      "badge": "masterTeacher,jiTeam",
      "circles": "00000000-0000-4000-8000-0000000000c0",
      "orderBy": "assetCount",
      "page": 1,
      "pageLimit": 10
    } satisfies Endpoints["user.public_user.BrowsePublicUser"]["req"],
    query: "page=1&pageLimit=10&circles=00000000-0000-4000-8000-0000000000c0&orderBy=assetCount&badge=masterTeacher%2CjiTeam",
    backend: "decodes",
  },
  "user.public_user.BrowseUserJigs": {
    value: {
      "page": 0,
      "pageLimit": 4
    } satisfies Endpoints["user.public_user.BrowseUserJigs"]["req"],
    query: "page=0&pageLimit=4",
    backend: "decodes",
  },
  "user.public_user.BrowseUserPlaylists": {
    value: {
      "page": 0,
      "pageLimit": 4
    } satisfies Endpoints["user.public_user.BrowseUserPlaylists"]["req"],
    query: "page=0&pageLimit=4",
    backend: "decodes",
  },
  "user.public_user.BrowseUserResources": {
    value: {
      "page": 0,
      "pageLimit": 4
    } satisfies Endpoints["user.public_user.BrowseUserResources"]["req"],
    query: "page=0&pageLimit=4",
    backend: "decodes",
  },
  "user.public_user.SearchPublicUser": {
    value: {
      "languagesSpoken": "en,he",
      "persona": "Teacher",
      "q": "ana"
    } satisfies Endpoints["user.public_user.SearchPublicUser"]["req"],
    query: "q=ana&languagesSpoken=en%2Che&persona=Teacher",
    backend: "decodes",
  },
};
