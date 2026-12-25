// Typed mirror of fixtures/routes.json: the Route to_string / from_url table. Written from the golden by the tooling that captured it; the
// tests check that it equals the golden, and tsc checks it against the hand-written types. Do not edit.
import type { RouteQueryForm, RouteTableConstructed, RouteTableUrl } from "../routes.ts";

export const constructed = [
  {
    variant: "NotFound",
    route: "NotFound",
    url: "/404",
    fromUrl: {
      route: "NotFound",
      url: "/404",
    },
    roundTrips: true,
  },
  {
    variant: "Home.Home",
    route: {
      Home: "Home",
    },
    url: "/",
    fromUrl: {
      route: {
        Home: "Home",
      },
      url: "/",
    },
    roundTrips: true,
  },
  {
    variant: "Home.Search(None)",
    route: {
      Home: {
        Search: null,
      },
    },
    url: "/home/search",
    fromUrl: {
      route: {
        Home: {
          Search: {
            q: "",
            language: null,
            is_rated: null,
            user_id: null,
            age_ranges: [],
            affiliations: [],
            categories: [],
          },
        },
      },
      url: "/home/search?",
    },
    roundTrips: false,
  },
  {
    variant: "Home.Search(default)",
    route: {
      Home: {
        Search: {
          q: "",
          language: null,
          is_rated: null,
          user_id: null,
          age_ranges: [],
          affiliations: [],
          categories: [],
        },
      },
    },
    url: "/home/search?",
    fromUrl: {
      route: {
        Home: {
          Search: {
            q: "",
            language: null,
            is_rated: null,
            user_id: null,
            age_ranges: [],
            affiliations: [],
            categories: [],
          },
        },
      },
      url: "/home/search?",
    },
    roundTrips: true,
  },
  {
    variant: "Home.Search(full)",
    route: {
      Home: {
        Search: {
          q: "shalom aleichem",
          language: "he",
          is_rated: true,
          user_id: "00000000-0000-4000-8000-000000000006",
          age_ranges: [
            "00000000-0000-4000-8000-00000000000a",
            "00000000-0000-4000-8000-00000000000b",
          ],
          affiliations: [],
          categories: [],
        },
      },
    },
    url: "/home/search?q=shalom+aleichem&language=he&isRated=true&userId=00000000-0000-4000-8000-000000000006&ageRanges=00000000-0000-4000-8000-00000000000a%2C00000000-0000-4000-8000-00000000000b",
    fromUrl: {
      route: {
        Home: {
          Search: {
            q: "shalom aleichem",
            language: "he",
            is_rated: true,
            user_id: "00000000-0000-4000-8000-000000000006",
            age_ranges: [
              "00000000-0000-4000-8000-00000000000a",
              "00000000-0000-4000-8000-00000000000b",
            ],
            affiliations: [],
            categories: [],
          },
        },
      },
      url: "/home/search?q=shalom+aleichem&language=he&isRated=true&userId=00000000-0000-4000-8000-000000000006&ageRanges=00000000-0000-4000-8000-00000000000a%2C00000000-0000-4000-8000-00000000000b",
    },
    roundTrips: true,
  },
  {
    variant: "Home.Help",
    route: {
      Home: "Help",
    },
    url: "/home/help",
    fromUrl: {
      route: {
        Home: "Help",
      },
      url: "/home/help",
    },
    roundTrips: true,
  },
  {
    variant: "Home.Pricing.Individual",
    route: {
      Home: {
        Pricing: "Individual",
      },
    },
    url: "/home/pricing",
    fromUrl: {
      route: {
        Home: {
          Pricing: "Individual",
        },
      },
      url: "/home/pricing",
    },
    roundTrips: true,
  },
  {
    variant: "Home.Pricing.Schools",
    route: {
      Home: {
        Pricing: "Schools",
      },
    },
    url: "/home/pricing/school",
    fromUrl: {
      route: {
        Home: {
          Pricing: "Schools",
        },
      },
      url: "/home/pricing/school",
    },
    roundTrips: true,
  },
  {
    variant: "Home.Plan.Basic",
    route: {
      Home: {
        Plan: "Basic",
      },
    },
    url: "/home/plan/basic",
    fromUrl: {
      route: {
        Home: {
          Plan: "Basic",
        },
      },
      url: "/home/plan/basic",
    },
    roundTrips: true,
  },
  {
    variant: "Home.Plan.Pro",
    route: {
      Home: {
        Plan: "Pro",
      },
    },
    url: "/home/plan/pro",
    fromUrl: {
      route: {
        Home: {
          Plan: "Pro",
        },
      },
      url: "/home/plan/pro",
    },
    roundTrips: true,
  },
  {
    variant: "Home.Plan.School",
    route: {
      Home: {
        Plan: "School",
      },
    },
    url: "/home/plan/school",
    fromUrl: {
      route: {
        Home: {
          Plan: "School",
        },
      },
      url: "/home/plan/school",
    },
    roundTrips: true,
  },
  {
    variant: "Kids.StudentCode(None)",
    route: {
      Kids: {
        StudentCode: null,
      },
    },
    url: "/kids",
    fromUrl: {
      route: {
        Kids: {
          StudentCode: null,
        },
      },
      url: "/kids",
    },
    roundTrips: true,
  },
  {
    variant: "Kids.StudentCode(Some)",
    route: {
      Kids: {
        StudentCode: "123456",
      },
    },
    url: "/kids/123456",
    fromUrl: {
      route: {
        Kids: {
          StudentCode: "123456",
        },
      },
      url: "/kids/123456",
    },
    roundTrips: true,
  },
  {
    variant: "Classroom.Codes.Jigs",
    route: {
      Classroom: {
        Codes: "Jigs",
      },
    },
    url: "/classroom/codes",
    fromUrl: {
      route: {
        Classroom: {
          Codes: "Jigs",
        },
      },
      url: "/classroom/codes",
    },
    roundTrips: true,
  },
  {
    variant: "Classroom.Codes.JigCodes",
    route: {
      Classroom: {
        Codes: {
          JigCodes: "00000000-0000-4000-8000-000000000001",
        },
      },
    },
    url: "/classroom/codes/00000000-0000-4000-8000-000000000001",
    fromUrl: {
      route: {
        Classroom: {
          Codes: {
            JigCodes: "00000000-0000-4000-8000-000000000001",
          },
        },
      },
      url: "/classroom/codes/00000000-0000-4000-8000-000000000001",
    },
    roundTrips: true,
  },
  {
    variant: "Classroom.Codes.JigCodeSession",
    route: {
      Classroom: {
        Codes: {
          JigCodeSession: [
            "00000000-0000-4000-8000-000000000001",
            123456,
          ],
        },
      },
    },
    url: "/classroom/codes/00000000-0000-4000-8000-000000000001/123456/sessions",
    fromUrl: {
      route: {
        Classroom: {
          Codes: {
            JigCodeSession: [
              "00000000-0000-4000-8000-000000000001",
              123456,
            ],
          },
        },
      },
      url: "/classroom/codes/00000000-0000-4000-8000-000000000001/123456/sessions",
    },
    roundTrips: true,
  },
  {
    variant: "Community.Landing",
    route: {
      Community: "Landing",
    },
    url: "/community",
    fromUrl: {
      route: {
        Community: "Landing",
      },
      url: "/community",
    },
    roundTrips: true,
  },
  {
    variant: "Community.Search(empty)",
    route: {
      Community: {
        Search: {
          q: "",
        },
      },
    },
    url: "/community/search?",
    fromUrl: {
      route: {
        Community: {
          Search: {
            q: "",
          },
        },
      },
      url: "/community/search?",
    },
    roundTrips: true,
  },
  {
    variant: "Community.Search(q)",
    route: {
      Community: {
        Search: {
          q: "torah & mitzvot",
        },
      },
    },
    url: "/community/search?q=torah+%26+mitzvot",
    fromUrl: {
      route: {
        Community: {
          Search: {
            q: "torah & mitzvot",
          },
        },
      },
      url: "/community/search?q=torah+%26+mitzvot",
    },
    roundTrips: true,
  },
  {
    variant: "Community.Members.List",
    route: {
      Community: {
        Members: "List",
      },
    },
    url: "/community/members",
    fromUrl: {
      route: {
        Community: {
          Members: "List",
        },
      },
      url: "/community/members",
    },
    roundTrips: true,
  },
  {
    variant: "Community.Members.Member",
    route: {
      Community: {
        Members: {
          Member: "00000000-0000-4000-8000-000000000006",
        },
      },
    },
    url: "/community/members/00000000-0000-4000-8000-000000000006",
    fromUrl: {
      route: {
        Community: {
          Members: {
            Member: "00000000-0000-4000-8000-000000000006",
          },
        },
      },
      url: "/community/members/00000000-0000-4000-8000-000000000006",
    },
    roundTrips: true,
  },
  {
    variant: "Community.Circles.List",
    route: {
      Community: {
        Circles: "List",
      },
    },
    url: "/community/circles",
    fromUrl: {
      route: {
        Community: {
          Circles: "List",
        },
      },
      url: "/community/circles",
    },
    roundTrips: true,
  },
  {
    variant: "Community.Circles.Circle",
    route: {
      Community: {
        Circles: {
          Circle: "00000000-0000-4000-8000-000000000007",
        },
      },
    },
    url: "/community/circles/00000000-0000-4000-8000-000000000007",
    fromUrl: {
      route: {
        Community: {
          Circles: {
            Circle: "00000000-0000-4000-8000-000000000007",
          },
        },
      },
      url: "/community/circles/00000000-0000-4000-8000-000000000007",
    },
    roundTrips: true,
  },
  {
    variant: "Community.Courses",
    route: {
      Community: "Courses",
    },
    url: "/community/courses",
    fromUrl: {
      route: {
        Community: "Courses",
      },
      url: "/community/courses",
    },
    roundTrips: true,
  },
  {
    variant: "Dev.Showcase",
    route: {
      Dev: {
        Showcase: [
          "001",
          "main",
        ],
      },
    },
    url: "/dev/showcase/001?page=main",
    fromUrl: {
      route: {
        Dev: {
          Showcase: [
            "001",
            "main",
          ],
        },
      },
      url: "/dev/showcase/001?page=main",
    },
    roundTrips: true,
  },
  {
    variant: "Dev.Scratch",
    route: {
      Dev: {
        Scratch: [
          "001",
          "",
        ],
      },
    },
    url: "/dev/scratch/001?page=",
    fromUrl: {
      route: {
        Dev: {
          Scratch: [
            "001",
            "",
          ],
        },
      },
      url: "/dev/scratch/001?page=",
    },
    roundTrips: true,
  },
  {
    variant: "User.NoAuth",
    route: {
      User: "NoAuth",
    },
    url: "/user/no-auth",
    fromUrl: {
      route: {
        User: "NoAuth",
      },
      url: "/user/no-auth",
    },
    roundTrips: true,
  },
  {
    variant: "User.Settings",
    route: {
      User: "Settings",
    },
    url: "/user/settings",
    fromUrl: {
      route: {
        User: "Settings",
      },
      url: "/user/settings",
    },
    roundTrips: true,
  },
  {
    variant: "User.Likes",
    route: {
      User: "Likes",
    },
    url: "/user/likes",
    fromUrl: {
      route: {
        User: "Likes",
      },
      url: "/user/likes",
    },
    roundTrips: true,
  },
  {
    variant: "User.RegisterOauth",
    route: {
      User: {
        RegisterOauth: {
          Google: "code-1",
        },
      },
    },
    url: "/user/register-oauth",
    fromUrl: {
      route: {
        User: "NoAuth",
      },
      url: "/user/no-auth",
    },
    roundTrips: false,
  },
  {
    variant: "User.LoginOauth",
    route: {
      User: {
        LoginOauth: {
          Google: "code-1",
        },
      },
    },
    url: "/user/login-oauth",
    fromUrl: {
      route: {
        User: "NoAuth",
      },
      url: "/user/no-auth",
    },
    roundTrips: false,
  },
  {
    variant: "User.Login(default)",
    route: {
      User: {
        Login: {
          redirect: "",
          basic_tried_oauth: false,
        },
      },
    },
    url: "/user/login?",
    fromUrl: {
      route: {
        User: {
          Login: {
            redirect: "",
            basic_tried_oauth: false,
          },
        },
      },
      url: "/user/login?",
    },
    roundTrips: true,
  },
  {
    variant: "User.Login(redirect)",
    route: {
      User: {
        Login: {
          redirect: "/asset/edit/studio?x=1",
          basic_tried_oauth: false,
        },
      },
    },
    url: "/user/login?redirect=%2Fasset%2Fedit%2Fstudio%3Fx%3D1",
    fromUrl: {
      route: {
        User: {
          Login: {
            redirect: "/asset/edit/studio?x=1",
            basic_tried_oauth: false,
          },
        },
      },
      url: "/user/login?redirect=%2Fasset%2Fedit%2Fstudio%3Fx%3D1",
    },
    roundTrips: true,
  },
  {
    variant: "User.Login(basic_tried_oauth)",
    route: {
      User: {
        Login: {
          redirect: "",
          basic_tried_oauth: true,
        },
      },
    },
    url: "/user/login?basic_tried_oauth=true",
    fromUrl: {
      route: {
        User: {
          Login: {
            redirect: "",
            basic_tried_oauth: true,
          },
        },
      },
      url: "/user/login?basic_tried_oauth=true",
    },
    roundTrips: true,
  },
  {
    variant: "User.Register(default)",
    route: {
      User: {
        Register: {
          login_before_register: false,
        },
      },
    },
    url: "/user/register?login_before_register=false",
    fromUrl: {
      route: {
        User: {
          Register: {
            login_before_register: false,
          },
        },
      },
      url: "/user/register?login_before_register=false",
    },
    roundTrips: true,
  },
  {
    variant: "User.Register(login_before_register)",
    route: {
      User: {
        Register: {
          login_before_register: true,
        },
      },
    },
    url: "/user/register?login_before_register=true",
    fromUrl: {
      route: {
        User: {
          Register: {
            login_before_register: true,
          },
        },
      },
      url: "/user/register?login_before_register=true",
    },
    roundTrips: true,
  },
  {
    variant: "User.ContinueRegistration(None)",
    route: {
      User: {
        ContinueRegistration: null,
      },
    },
    url: "/user/continue-registration",
    fromUrl: {
      route: {
        User: {
          ContinueRegistration: null,
        },
      },
      url: "/user/continue-registration",
    },
    roundTrips: true,
  },
  {
    variant: "User.ContinueRegistration(Some)",
    route: {
      User: {
        ContinueRegistration: {
          email: "dana@example.com",
          name: "Dana Levi",
          profile_picture: null,
          given_name: "Dana",
          family_name: "Levi",
          locale: "he",
        },
      },
    },
    url: "/user/continue-registration?email=dana%40example.com&name=Dana+Levi&givenName=Dana&familyName=Levi&locale=he",
    fromUrl: {
      route: {
        User: {
          ContinueRegistration: {
            email: "dana@example.com",
            name: "Dana Levi",
            profile_picture: null,
            given_name: "Dana",
            family_name: "Levi",
            locale: "he",
          },
        },
      },
      url: "/user/continue-registration?email=dana%40example.com&name=Dana+Levi&givenName=Dana&familyName=Levi&locale=he",
    },
    roundTrips: true,
  },
  {
    variant: "User.SendEmailConfirmation",
    route: {
      User: {
        SendEmailConfirmation: "dana@example.com",
      },
    },
    url: "/user/send-email-confirmation/dana@example.com",
    fromUrl: {
      route: {
        User: {
          SendEmailConfirmation: "dana@example.com",
        },
      },
      url: "/user/send-email-confirmation/dana@example.com",
    },
    roundTrips: true,
  },
  {
    variant: "User.VerifyEmail",
    route: {
      User: {
        VerifyEmail: "token-1",
      },
    },
    url: "/user/verify-email/token-1",
    fromUrl: {
      route: {
        User: {
          VerifyEmail: "token-1",
        },
      },
      url: "/user/verify-email/token-1",
    },
    roundTrips: true,
  },
  {
    variant: "User.PasswordReset",
    route: {
      User: {
        PasswordReset: "token-2",
      },
    },
    url: "/user/password-reset/token-2",
    fromUrl: {
      route: {
        User: {
          PasswordReset: "token-2",
        },
      },
      url: "/user/password-reset/token-2",
    },
    roundTrips: true,
  },
  {
    variant: "User.SchoolStart(None)",
    route: {
      User: {
        SchoolStart: [
          "SchoolLevel1Annually",
          null,
        ],
      },
    },
    url: "/user/school-start/school-level-1-annually",
    fromUrl: {
      route: {
        User: {
          SchoolStart: [
            "SchoolLevel1Annually",
            null,
          ],
        },
      },
      url: "/user/school-start/school-level-1-annually",
    },
    roundTrips: true,
  },
  {
    variant: "User.SchoolStart(promo)",
    route: {
      User: {
        SchoolStart: [
          "SchoolLevel1Annually",
          "PROMO10",
        ],
      },
    },
    url: "/user/school-start/school-level-1-annually?promo=PROMO10",
    fromUrl: {
      route: {
        User: {
          SchoolStart: [
            "SchoolLevel1Annually",
            "PROMO10",
          ],
        },
      },
      url: "/user/school-start/school-level-1-annually?promo=PROMO10",
    },
    roundTrips: true,
  },
  {
    variant: "User.SchoolEnd",
    route: {
      User: "SchoolEnd",
    },
    url: "/user/school-end",
    fromUrl: {
      route: {
        User: "SchoolEnd",
      },
      url: "/user/school-end",
    },
    roundTrips: true,
  },
  {
    variant: "User.Subscribe1(None)",
    route: {
      User: {
        Subscribe1: [
          "IndividualProMonthly",
          null,
        ],
      },
    },
    url: "/user/subscribe-1/individual-pro-monthly",
    fromUrl: {
      route: {
        User: {
          Subscribe1: [
            "IndividualProMonthly",
            null,
          ],
        },
      },
      url: "/user/subscribe-1/individual-pro-monthly",
    },
    roundTrips: true,
  },
  {
    variant: "User.Subscribe1(promo)",
    route: {
      User: {
        Subscribe1: [
          "IndividualBasicAnnually",
          "PROMO10",
        ],
      },
    },
    url: "/user/subscribe-1/individual-basic-annually?promo=PROMO10",
    fromUrl: {
      route: {
        User: {
          Subscribe1: [
            "IndividualBasicAnnually",
            "PROMO10",
          ],
        },
      },
      url: "/user/subscribe-1/individual-basic-annually?promo=PROMO10",
    },
    roundTrips: true,
  },
  {
    variant: "User.Subscribe2(None)",
    route: {
      User: {
        Subscribe2: [
          "IndividualProAnnually",
          null,
          null,
        ],
      },
    },
    url: "/user/subscribe-2/individual-pro-annually",
    fromUrl: {
      route: {
        User: {
          Subscribe2: [
            "IndividualProAnnually",
            null,
            null,
          ],
        },
      },
      url: "/user/subscribe-2/individual-pro-annually",
    },
    roundTrips: true,
  },
  {
    variant: "User.Subscribe2(params,promo)",
    route: {
      User: {
        Subscribe2: [
          "IndividualProAnnually",
          {
            setup_intent: "seti_1",
            setup_intent_client_secret: "seti_1_secret",
            redirect_status: "Succeeded",
          },
          "PROMO10",
        ],
      },
    },
    url: "/user/subscribe-2/individual-pro-annually?promo=PROMO10",
    fromUrl: {
      route: {
        User: {
          Subscribe2: [
            "IndividualProAnnually",
            {
              setup_intent: null,
              setup_intent_client_secret: null,
              redirect_status: null,
            },
            "PROMO10",
          ],
        },
      },
      url: "/user/subscribe-2/individual-pro-annually?promo=PROMO10",
    },
    roundTrips: false,
  },
  {
    variant: "User.Welcome(false)",
    route: {
      User: {
        Welcome: {
          subscribed: false,
        },
      },
    },
    url: "/user/welcome?subscribed=false",
    fromUrl: {
      route: {
        User: {
          Welcome: {
            subscribed: false,
          },
        },
      },
      url: "/user/welcome?subscribed=false",
    },
    roundTrips: true,
  },
  {
    variant: "User.Welcome(true)",
    route: {
      User: {
        Welcome: {
          subscribed: true,
        },
      },
    },
    url: "/user/welcome?subscribed=true",
    fromUrl: {
      route: {
        User: {
          Welcome: {
            subscribed: true,
          },
        },
      },
      url: "/user/welcome?subscribed=true",
    },
    roundTrips: true,
  },
  {
    variant: "Admin.Landing",
    route: {
      Admin: "Landing",
    },
    url: "/admin",
    fromUrl: {
      route: {
        Admin: "Landing",
      },
      url: "/admin",
    },
    roundTrips: true,
  },
  {
    variant: "Admin.FeaturedJigs",
    route: {
      Admin: "FeaturedJigs",
    },
    url: "/admin/features-jigs",
    fromUrl: {
      route: {
        Admin: "FeaturedJigs",
      },
      url: "/admin/features-jigs",
    },
    roundTrips: true,
  },
  {
    variant: "Admin.FeaturedPlaylists",
    route: {
      Admin: "FeaturedPlaylists",
    },
    url: "/admin/featured-playlists",
    fromUrl: {
      route: {
        Admin: "FeaturedPlaylists",
      },
      url: "/admin/featured-playlists",
    },
    roundTrips: true,
  },
  {
    variant: "Admin.Categories",
    route: {
      Admin: "Categories",
    },
    url: "/admin/categories",
    fromUrl: {
      route: {
        Admin: "Categories",
      },
      url: "/admin/categories",
    },
    roundTrips: true,
  },
  {
    variant: "Admin.Locale",
    route: {
      Admin: "Locale",
    },
    url: "/admin/locale",
    fromUrl: {
      route: {
        Admin: "Locale",
      },
      url: "/admin/locale",
    },
    roundTrips: true,
  },
  {
    variant: "Admin.JigCuration.Table",
    route: {
      Admin: {
        JigCuration: "Table",
      },
    },
    url: "/admin/jig-curation",
    fromUrl: {
      route: {
        Admin: {
          JigCuration: "Table",
        },
      },
      url: "/admin/jig-curation",
    },
    roundTrips: true,
  },
  {
    variant: "Admin.JigCuration.Jig",
    route: {
      Admin: {
        JigCuration: {
          Jig: "00000000-0000-4000-8000-000000000001",
        },
      },
    },
    url: "/admin/jig-curation/00000000-0000-4000-8000-000000000001",
    fromUrl: {
      route: {
        Admin: {
          JigCuration: {
            Jig: "00000000-0000-4000-8000-000000000001",
          },
        },
      },
      url: "/admin/jig-curation/00000000-0000-4000-8000-000000000001",
    },
    roundTrips: true,
  },
  {
    variant: "Admin.ResourceCuration.Table",
    route: {
      Admin: {
        ResourceCuration: "Table",
      },
    },
    url: "/admin/resource-curation",
    fromUrl: {
      route: {
        Admin: {
          ResourceCuration: "Table",
        },
      },
      url: "/admin/resource-curation",
    },
    roundTrips: true,
  },
  {
    variant: "Admin.ResourceCuration.Resource",
    route: {
      Admin: {
        ResourceCuration: {
          Resource: "00000000-0000-4000-8000-000000000003",
        },
      },
    },
    url: "/admin/resource-curation/00000000-0000-4000-8000-000000000003",
    fromUrl: {
      route: {
        Admin: {
          ResourceCuration: {
            Resource: "00000000-0000-4000-8000-000000000003",
          },
        },
      },
      url: "/admin/resource-curation/00000000-0000-4000-8000-000000000003",
    },
    roundTrips: true,
  },
  {
    variant: "Admin.CourseCuration.Table",
    route: {
      Admin: {
        CourseCuration: "Table",
      },
    },
    url: "/admin/course-curation",
    fromUrl: {
      route: {
        Admin: {
          CourseCuration: "Table",
        },
      },
      url: "/admin/course-curation",
    },
    roundTrips: true,
  },
  {
    variant: "Admin.CourseCuration.Course",
    route: {
      Admin: {
        CourseCuration: {
          Course: "00000000-0000-4000-8000-000000000004",
        },
      },
    },
    url: "/admin/course-curation/00000000-0000-4000-8000-000000000004",
    fromUrl: {
      route: {
        Admin: {
          CourseCuration: {
            Course: "00000000-0000-4000-8000-000000000004",
          },
        },
      },
      url: "/admin/course-curation/00000000-0000-4000-8000-000000000004",
    },
    roundTrips: true,
  },
  {
    variant: "Admin.PlaylistCuration.Table",
    route: {
      Admin: {
        PlaylistCuration: "Table",
      },
    },
    url: "/admin/playlist-curation",
    fromUrl: {
      route: {
        Admin: {
          PlaylistCuration: "Table",
        },
      },
      url: "/admin/playlist-curation",
    },
    roundTrips: true,
  },
  {
    variant: "Admin.PlaylistCuration.Playlist",
    route: {
      Admin: {
        PlaylistCuration: {
          Playlist: "00000000-0000-4000-8000-000000000002",
        },
      },
    },
    url: "/admin/playlist-curation/00000000-0000-4000-8000-000000000002",
    fromUrl: {
      route: {
        Admin: {
          PlaylistCuration: {
            Playlist: "00000000-0000-4000-8000-000000000002",
          },
        },
      },
      url: "/admin/playlist-curation/00000000-0000-4000-8000-000000000002",
    },
    roundTrips: true,
  },
  {
    variant: "Admin.Schools.Table",
    route: {
      Admin: {
        Schools: "Table",
      },
    },
    url: "/admin/schools",
    fromUrl: {
      route: {
        Admin: {
          Schools: "Table",
        },
      },
      url: "/admin/schools",
    },
    roundTrips: true,
  },
  {
    variant: "Admin.Schools.School",
    route: {
      Admin: {
        Schools: {
          School: "00000000-0000-4000-8000-000000000008",
        },
      },
    },
    url: "/admin/schools/00000000-0000-4000-8000-000000000008",
    fromUrl: {
      route: {
        Admin: {
          Schools: {
            School: "00000000-0000-4000-8000-000000000008",
          },
        },
      },
      url: "/admin/schools/00000000-0000-4000-8000-000000000008",
    },
    roundTrips: true,
  },
  {
    variant: "Admin.Images",
    route: {
      Admin: "Images",
    },
    url: "/admin/images",
    fromUrl: {
      route: {
        Admin: "Images",
      },
      url: "/admin/images",
    },
    roundTrips: true,
  },
  {
    variant: "Admin.Users.Table",
    route: {
      Admin: {
        Users: "Table",
      },
    },
    url: "/admin/users",
    fromUrl: {
      route: {
        Admin: {
          Users: "Table",
        },
      },
      url: "/admin/users",
    },
    roundTrips: true,
  },
  {
    variant: "Admin.Users.User",
    route: {
      Admin: {
        Users: {
          User: "00000000-0000-4000-8000-000000000006",
        },
      },
    },
    url: "/admin/users/00000000-0000-4000-8000-000000000006",
    fromUrl: {
      route: {
        Admin: {
          Users: {
            User: "00000000-0000-4000-8000-000000000006",
          },
        },
      },
      url: "/admin/users/00000000-0000-4000-8000-000000000006",
    },
    roundTrips: true,
  },
  {
    variant: "Admin.ImageSearch(None)",
    route: {
      Admin: {
        ImageSearch: null,
      },
    },
    url: "/admin/image-search",
    fromUrl: {
      route: {
        Admin: {
          ImageSearch: null,
        },
      },
      url: "/admin/image-search",
    },
    roundTrips: true,
  },
  {
    variant: "Admin.ImageSearch(Some)",
    route: {
      Admin: {
        ImageSearch: {
          q: "lion",
          size: null,
          page: 2,
          styles: [],
          age_ranges: [],
          affiliations: [],
          categories: [],
          tags: [],
          tags_priority: [],
          is_premium: null,
          is_published: null,
          page_limit: null,
        },
      },
    },
    url: "/admin/image-search?q=lion&page=2",
    fromUrl: {
      route: {
        Admin: {
          ImageSearch: {
            q: "lion",
            size: null,
            page: 2,
            styles: [],
            age_ranges: [],
            affiliations: [],
            categories: [],
            tags: [],
            tags_priority: [],
            is_premium: null,
            is_published: null,
            page_limit: null,
          },
        },
      },
      url: "/admin/image-search?q=lion&page=2",
    },
    roundTrips: true,
  },
  {
    variant: "Admin.ImageAdd",
    route: {
      Admin: "ImageAdd",
    },
    url: "/admin/image-add",
    fromUrl: {
      route: {
        Admin: "ImageAdd",
      },
      url: "/admin/image-add",
    },
    roundTrips: true,
  },
  {
    variant: "Admin.ImageTags",
    route: {
      Admin: "ImageTags",
    },
    url: "/admin/image-tags",
    fromUrl: {
      route: {
        Admin: "ImageTags",
      },
      url: "/admin/image-tags",
    },
    roundTrips: true,
  },
  {
    variant: "Admin.ImageMeta(true)",
    route: {
      Admin: {
        ImageMeta: [
          "00000000-0000-4000-8000-000000000009",
          true,
        ],
      },
    },
    url: "/admin/image-meta/00000000-0000-4000-8000-000000000009/true",
    fromUrl: {
      route: {
        Admin: {
          ImageMeta: [
            "00000000-0000-4000-8000-000000000009",
            true,
          ],
        },
      },
      url: "/admin/image-meta/00000000-0000-4000-8000-000000000009/true",
    },
    roundTrips: true,
  },
  {
    variant: "Admin.ImageMeta(false)",
    route: {
      Admin: {
        ImageMeta: [
          "00000000-0000-4000-8000-000000000009",
          false,
        ],
      },
    },
    url: "/admin/image-meta/00000000-0000-4000-8000-000000000009/false",
    fromUrl: {
      route: {
        Admin: {
          ImageMeta: [
            "00000000-0000-4000-8000-000000000009",
            false,
          ],
        },
      },
      url: "/admin/image-meta/00000000-0000-4000-8000-000000000009/false",
    },
    roundTrips: true,
  },
  {
    variant: "Admin.Export",
    route: {
      Admin: "Export",
    },
    url: "/admin/export",
    fromUrl: {
      route: {
        Admin: "Export",
      },
      url: "/admin/export",
    },
    roundTrips: true,
  },
  {
    variant: "Admin.SearchSettings",
    route: {
      Admin: "SearchSettings",
    },
    url: "/admin/search-settings",
    fromUrl: {
      route: {
        Admin: "SearchSettings",
      },
      url: "/admin/search-settings",
    },
    roundTrips: true,
  },
  {
    variant: "Admin.ImageGeneration",
    route: {
      Admin: "ImageGeneration",
    },
    url: "/admin/image-generation",
    fromUrl: {
      route: {
        Admin: "ImageGeneration",
      },
      url: "/admin/image-generation",
    },
    roundTrips: true,
  },
  {
    variant: "Asset.Studio",
    route: {
      Asset: "Studio",
    },
    url: "/asset/edit/studio",
    fromUrl: {
      route: {
        Asset: "Studio",
      },
      url: "/asset/edit/studio",
    },
    roundTrips: true,
  },
  {
    variant: "Asset.JigGallery",
    route: {
      Asset: "JigGallery",
    },
    url: "/asset/edit/jig-gallery",
    fromUrl: {
      route: {
        Asset: "JigGallery",
      },
      url: "/asset/edit/jig-gallery",
    },
    roundTrips: true,
  },
  {
    variant: "Asset.PlaylistGallery",
    route: {
      Asset: "PlaylistGallery",
    },
    url: "/asset/edit/playlist-gallery",
    fromUrl: {
      route: {
        Asset: "PlaylistGallery",
      },
      url: "/asset/edit/playlist-gallery",
    },
    roundTrips: true,
  },
  {
    variant: "Asset.ResourceGallery",
    route: {
      Asset: "ResourceGallery",
    },
    url: "/asset/edit/resource-gallery",
    fromUrl: {
      route: {
        Asset: "ResourceGallery",
      },
      url: "/asset/edit/resource-gallery",
    },
    roundTrips: true,
  },
  {
    variant: "Asset.CourseGallery",
    route: {
      Asset: "CourseGallery",
    },
    url: "/asset/edit/course-gallery",
    fromUrl: {
      route: {
        Asset: "CourseGallery",
      },
      url: "/asset/edit/course-gallery",
    },
    roundTrips: true,
  },
  {
    variant: "Asset.AiCreator.Landing",
    route: {
      Asset: {
        AiCreator: "Landing",
      },
    },
    url: "/asset/edit/ai-creator",
    fromUrl: {
      route: {
        Asset: {
          AiCreator: "Landing",
        },
      },
      url: "/asset/edit/ai-creator",
    },
    roundTrips: true,
  },
  {
    variant: "Asset.AiCreator.Job",
    route: {
      Asset: {
        AiCreator: {
          Job: "00000000-0000-4000-8000-00000000000f",
        },
      },
    },
    url: "/asset/edit/ai-creator/job/00000000-0000-4000-8000-00000000000f",
    fromUrl: {
      route: {
        Asset: {
          AiCreator: {
            Job: "00000000-0000-4000-8000-00000000000f",
          },
        },
      },
      url: "/asset/edit/ai-creator/job/00000000-0000-4000-8000-00000000000f",
    },
    roundTrips: true,
  },
  {
    variant: "Asset.AiCreator.Debug",
    route: {
      Asset: {
        AiCreator: "Debug",
      },
    },
    url: "/asset/edit/ai-creator/debug",
    fromUrl: {
      route: {
        Asset: {
          AiCreator: "Debug",
        },
      },
      url: "/asset/edit/ai-creator/debug",
    },
    roundTrips: true,
  },
  {
    variant: "Asset.Edit.Jig.Landing",
    route: {
      Asset: {
        Edit: {
          Jig: [
            "00000000-0000-4000-8000-000000000001",
            "Landing",
          ],
        },
      },
    },
    url: "/asset/edit/jig/00000000-0000-4000-8000-000000000001",
    fromUrl: {
      route: {
        Asset: {
          Edit: {
            Jig: [
              "00000000-0000-4000-8000-000000000001",
              "Landing",
            ],
          },
        },
      },
      url: "/asset/edit/jig/00000000-0000-4000-8000-000000000001",
    },
    roundTrips: true,
  },
  {
    variant: "Asset.Edit.Jig.Module",
    route: {
      Asset: {
        Edit: {
          Jig: [
            "00000000-0000-4000-8000-000000000001",
            {
              Module: "00000000-0000-4000-8000-00000000000d",
            },
          ],
        },
      },
    },
    url: "/asset/edit/jig/00000000-0000-4000-8000-000000000001/00000000-0000-4000-8000-00000000000d",
    fromUrl: {
      route: {
        Asset: {
          Edit: {
            Jig: [
              "00000000-0000-4000-8000-000000000001",
              {
                Module: "00000000-0000-4000-8000-00000000000d",
              },
            ],
          },
        },
      },
      url: "/asset/edit/jig/00000000-0000-4000-8000-000000000001/00000000-0000-4000-8000-00000000000d",
    },
    roundTrips: true,
  },
  {
    variant: "Asset.Edit.Jig.Publish",
    route: {
      Asset: {
        Edit: {
          Jig: [
            "00000000-0000-4000-8000-000000000001",
            "Publish",
          ],
        },
      },
    },
    url: "/asset/edit/jig/00000000-0000-4000-8000-000000000001/publish",
    fromUrl: {
      route: {
        Asset: {
          Edit: {
            Jig: [
              "00000000-0000-4000-8000-000000000001",
              "Publish",
            ],
          },
        },
      },
      url: "/asset/edit/jig/00000000-0000-4000-8000-000000000001/publish",
    },
    roundTrips: true,
  },
  {
    variant: "Asset.Edit.Jig.QuestionBank",
    route: {
      Asset: {
        Edit: {
          Jig: [
            "00000000-0000-4000-8000-000000000001",
            "QuestionBank",
          ],
        },
      },
    },
    url: "/asset/edit/jig/00000000-0000-4000-8000-000000000001/question-bank",
    fromUrl: {
      route: {
        Asset: {
          Edit: {
            Jig: [
              "00000000-0000-4000-8000-000000000001",
              "QuestionBank",
            ],
          },
        },
      },
      url: "/asset/edit/jig/00000000-0000-4000-8000-000000000001/question-bank",
    },
    roundTrips: true,
  },
  {
    variant: "Asset.Edit.Jig.AssessReview",
    route: {
      Asset: {
        Edit: {
          Jig: [
            "00000000-0000-4000-8000-000000000001",
            "AssessReview",
          ],
        },
      },
    },
    url: "/asset/edit/jig/00000000-0000-4000-8000-000000000001/assess-review",
    fromUrl: {
      route: {
        Asset: {
          Edit: {
            Jig: [
              "00000000-0000-4000-8000-000000000001",
              "AssessReview",
            ],
          },
        },
      },
      url: "/asset/edit/jig/00000000-0000-4000-8000-000000000001/assess-review",
    },
    roundTrips: true,
  },
  {
    variant: "Asset.Edit.Resource.Landing",
    route: {
      Asset: {
        Edit: {
          Resource: [
            "00000000-0000-4000-8000-000000000003",
            "Landing",
          ],
        },
      },
    },
    url: "/asset/edit/resource/00000000-0000-4000-8000-000000000003",
    fromUrl: {
      route: {
        Asset: {
          Edit: {
            Resource: [
              "00000000-0000-4000-8000-000000000003",
              "Landing",
            ],
          },
        },
      },
      url: "/asset/edit/resource/00000000-0000-4000-8000-000000000003",
    },
    roundTrips: true,
  },
  {
    variant: "Asset.Edit.Resource.Cover",
    route: {
      Asset: {
        Edit: {
          Resource: [
            "00000000-0000-4000-8000-000000000003",
            {
              Cover: "00000000-0000-4000-8000-00000000000d",
            },
          ],
        },
      },
    },
    url: "/asset/edit/resource/00000000-0000-4000-8000-000000000003/cover/00000000-0000-4000-8000-00000000000d",
    fromUrl: {
      route: {
        Asset: {
          Edit: {
            Resource: [
              "00000000-0000-4000-8000-000000000003",
              {
                Cover: "00000000-0000-4000-8000-00000000000d",
              },
            ],
          },
        },
      },
      url: "/asset/edit/resource/00000000-0000-4000-8000-000000000003/cover/00000000-0000-4000-8000-00000000000d",
    },
    roundTrips: true,
  },
  {
    variant: "Asset.Edit.Playlist.Landing",
    route: {
      Asset: {
        Edit: {
          Playlist: [
            "00000000-0000-4000-8000-000000000002",
            "Landing",
          ],
        },
      },
    },
    url: "/asset/edit/playlist/00000000-0000-4000-8000-000000000002",
    fromUrl: {
      route: {
        Asset: {
          Edit: {
            Playlist: [
              "00000000-0000-4000-8000-000000000002",
              "Landing",
            ],
          },
        },
      },
      url: "/asset/edit/playlist/00000000-0000-4000-8000-000000000002",
    },
    roundTrips: true,
  },
  {
    variant: "Asset.Edit.Playlist.Cover",
    route: {
      Asset: {
        Edit: {
          Playlist: [
            "00000000-0000-4000-8000-000000000002",
            {
              Cover: "00000000-0000-4000-8000-00000000000d",
            },
          ],
        },
      },
    },
    url: "/asset/edit/playlist/00000000-0000-4000-8000-000000000002/cover/00000000-0000-4000-8000-00000000000d",
    fromUrl: {
      route: {
        Asset: {
          Edit: {
            Playlist: [
              "00000000-0000-4000-8000-000000000002",
              {
                Cover: "00000000-0000-4000-8000-00000000000d",
              },
            ],
          },
        },
      },
      url: "/asset/edit/playlist/00000000-0000-4000-8000-000000000002/cover/00000000-0000-4000-8000-00000000000d",
    },
    roundTrips: true,
  },
  {
    variant: "Asset.Edit.Playlist.Publish",
    route: {
      Asset: {
        Edit: {
          Playlist: [
            "00000000-0000-4000-8000-000000000002",
            "Publish",
          ],
        },
      },
    },
    url: "/asset/edit/playlist/00000000-0000-4000-8000-000000000002/publish",
    fromUrl: {
      route: {
        Asset: {
          Edit: {
            Playlist: [
              "00000000-0000-4000-8000-000000000002",
              "Publish",
            ],
          },
        },
      },
      url: "/asset/edit/playlist/00000000-0000-4000-8000-000000000002/publish",
    },
    roundTrips: true,
  },
  {
    variant: "Asset.Edit.Course.Landing",
    route: {
      Asset: {
        Edit: {
          Course: [
            "00000000-0000-4000-8000-000000000004",
            "Landing",
          ],
        },
      },
    },
    url: "/asset/edit/course/00000000-0000-4000-8000-000000000004",
    fromUrl: {
      route: {
        Asset: {
          Edit: {
            Course: [
              "00000000-0000-4000-8000-000000000004",
              "Landing",
            ],
          },
        },
      },
      url: "/asset/edit/course/00000000-0000-4000-8000-000000000004",
    },
    roundTrips: true,
  },
  {
    variant: "Asset.Edit.Course.Unit(None)",
    route: {
      Asset: {
        Edit: {
          Course: [
            "00000000-0000-4000-8000-000000000004",
            {
              Unit: null,
            },
          ],
        },
      },
    },
    url: "/asset/edit/course/00000000-0000-4000-8000-000000000004/unit",
    fromUrl: {
      route: {
        Asset: {
          Edit: {
            Course: [
              "00000000-0000-4000-8000-000000000004",
              {
                Unit: null,
              },
            ],
          },
        },
      },
      url: "/asset/edit/course/00000000-0000-4000-8000-000000000004/unit",
    },
    roundTrips: true,
  },
  {
    variant: "Asset.Edit.Course.Unit(Some)",
    route: {
      Asset: {
        Edit: {
          Course: [
            "00000000-0000-4000-8000-000000000004",
            {
              Unit: "00000000-0000-4000-8000-000000000005",
            },
          ],
        },
      },
    },
    url: "/asset/edit/course/00000000-0000-4000-8000-000000000004/unit/00000000-0000-4000-8000-000000000005",
    fromUrl: {
      route: {
        Asset: {
          Edit: {
            Course: [
              "00000000-0000-4000-8000-000000000004",
              {
                Unit: "00000000-0000-4000-8000-000000000005",
              },
            ],
          },
        },
      },
      url: "/asset/edit/course/00000000-0000-4000-8000-000000000004/unit/00000000-0000-4000-8000-000000000005",
    },
    roundTrips: true,
  },
  {
    variant: "Asset.Edit.Course.Cover",
    route: {
      Asset: {
        Edit: {
          Course: [
            "00000000-0000-4000-8000-000000000004",
            {
              Cover: "00000000-0000-4000-8000-00000000000d",
            },
          ],
        },
      },
    },
    url: "/asset/edit/course/00000000-0000-4000-8000-000000000004/cover/00000000-0000-4000-8000-00000000000d",
    fromUrl: {
      route: {
        Asset: {
          Edit: {
            Course: [
              "00000000-0000-4000-8000-000000000004",
              {
                Cover: "00000000-0000-4000-8000-00000000000d",
              },
            ],
          },
        },
      },
      url: "/asset/edit/course/00000000-0000-4000-8000-000000000004/cover/00000000-0000-4000-8000-00000000000d",
    },
    roundTrips: true,
  },
  {
    variant: "Asset.Edit.Course.Publish",
    route: {
      Asset: {
        Edit: {
          Course: [
            "00000000-0000-4000-8000-000000000004",
            "Publish",
          ],
        },
      },
    },
    url: "/asset/edit/course/00000000-0000-4000-8000-000000000004/publish",
    fromUrl: {
      route: {
        Asset: {
          Edit: {
            Course: [
              "00000000-0000-4000-8000-000000000004",
              "Publish",
            ],
          },
        },
      },
      url: "/asset/edit/course/00000000-0000-4000-8000-000000000004/publish",
    },
    roundTrips: true,
  },
  {
    variant: "Asset.Play.Jig(default)",
    route: {
      Asset: {
        Play: {
          Jig: [
            "00000000-0000-4000-8000-000000000001",
            null,
            {
              draft_or_live: "Live",
              play_token: null,
              players_name: null,
              is_student: false,
              quota: false,
              direction: null,
              scoring: null,
              drag_assist: null,
            },
          ],
        },
      },
    },
    url: "/asset/play/jig/00000000-0000-4000-8000-000000000001?draft_or_live=live&is_student=false&quota=false",
    fromUrl: {
      route: {
        Asset: {
          Play: {
            Jig: [
              "00000000-0000-4000-8000-000000000001",
              null,
              {
                draft_or_live: "Live",
                play_token: null,
                players_name: null,
                is_student: false,
                quota: false,
                direction: null,
                scoring: null,
                drag_assist: null,
              },
            ],
          },
        },
      },
      url: "/asset/play/jig/00000000-0000-4000-8000-000000000001?draft_or_live=live&is_student=false&quota=false",
    },
    roundTrips: true,
  },
  {
    variant: "Asset.Play.Jig(draft)",
    route: {
      Asset: {
        Play: {
          Jig: [
            "00000000-0000-4000-8000-000000000001",
            null,
            {
              draft_or_live: "Draft",
              play_token: null,
              players_name: null,
              is_student: false,
              quota: false,
              direction: null,
              scoring: null,
              drag_assist: null,
            },
          ],
        },
      },
    },
    url: "/asset/play/jig/00000000-0000-4000-8000-000000000001?draft_or_live=draft&is_student=false&quota=false",
    fromUrl: {
      route: {
        Asset: {
          Play: {
            Jig: [
              "00000000-0000-4000-8000-000000000001",
              null,
              {
                draft_or_live: "Draft",
                play_token: null,
                players_name: null,
                is_student: false,
                quota: false,
                direction: null,
                scoring: null,
                drag_assist: null,
              },
            ],
          },
        },
      },
      url: "/asset/play/jig/00000000-0000-4000-8000-000000000001?draft_or_live=draft&is_student=false&quota=false",
    },
    roundTrips: true,
  },
  {
    variant: "Asset.Play.Jig(full)",
    route: {
      Asset: {
        Play: {
          Jig: [
            "00000000-0000-4000-8000-000000000001",
            null,
            {
              draft_or_live: "Draft",
              play_token: "tok-1",
              players_name: "Dana Levi",
              is_student: true,
              quota: true,
              direction: "RightToLeft",
              scoring: true,
              drag_assist: false,
            },
          ],
        },
      },
    },
    url: "/asset/play/jig/00000000-0000-4000-8000-000000000001?draft_or_live=draft&play_token=tok-1&players_name=Dana+Levi&is_student=true&quota=true&direction=rtl&scoring=true&drag_assist=false",
    fromUrl: {
      route: {
        Asset: {
          Play: {
            Jig: [
              "00000000-0000-4000-8000-000000000001",
              null,
              {
                draft_or_live: "Draft",
                play_token: "tok-1",
                players_name: "Dana Levi",
                is_student: true,
                quota: true,
                direction: "RightToLeft",
                scoring: true,
                drag_assist: false,
              },
            ],
          },
        },
      },
      url: "/asset/play/jig/00000000-0000-4000-8000-000000000001?draft_or_live=draft&play_token=tok-1&players_name=Dana+Levi&is_student=true&quota=true&direction=rtl&scoring=true&drag_assist=false",
    },
    roundTrips: true,
  },
  {
    variant: "Asset.Play.Jig(module)",
    route: {
      Asset: {
        Play: {
          Jig: [
            "00000000-0000-4000-8000-000000000001",
            "00000000-0000-4000-8000-00000000000d",
            {
              draft_or_live: "Live",
              play_token: null,
              players_name: null,
              is_student: false,
              quota: false,
              direction: null,
              scoring: null,
              drag_assist: null,
            },
          ],
        },
      },
    },
    url: "/asset/play/jig/00000000-0000-4000-8000-000000000001/00000000-0000-4000-8000-00000000000d?draft_or_live=live&is_student=false&quota=false",
    fromUrl: {
      route: {
        Asset: {
          Play: {
            Jig: [
              "00000000-0000-4000-8000-000000000001",
              "00000000-0000-4000-8000-00000000000d",
              {
                draft_or_live: "Live",
                play_token: null,
                players_name: null,
                is_student: false,
                quota: false,
                direction: null,
                scoring: null,
                drag_assist: null,
              },
            ],
          },
        },
      },
      url: "/asset/play/jig/00000000-0000-4000-8000-000000000001/00000000-0000-4000-8000-00000000000d?draft_or_live=live&is_student=false&quota=false",
    },
    roundTrips: true,
  },
  {
    variant: "Asset.Play.Playlist",
    route: {
      Asset: {
        Play: {
          Playlist: [
            "00000000-0000-4000-8000-000000000002",
            {
              draft_or_live: "Live",
              is_student: false,
            },
          ],
        },
      },
    },
    url: "/asset/play/playlist/00000000-0000-4000-8000-000000000002?draft_or_live=live&is_student=false",
    fromUrl: {
      route: {
        Asset: {
          Play: {
            Playlist: [
              "00000000-0000-4000-8000-000000000002",
              {
                draft_or_live: "Live",
                is_student: false,
              },
            ],
          },
        },
      },
      url: "/asset/play/playlist/00000000-0000-4000-8000-000000000002?draft_or_live=live&is_student=false",
    },
    roundTrips: true,
  },
  {
    variant: "Asset.Play.Playlist(draft,student)",
    route: {
      Asset: {
        Play: {
          Playlist: [
            "00000000-0000-4000-8000-000000000002",
            {
              draft_or_live: "Draft",
              is_student: true,
            },
          ],
        },
      },
    },
    url: "/asset/play/playlist/00000000-0000-4000-8000-000000000002?draft_or_live=draft&is_student=true",
    fromUrl: {
      route: {
        Asset: {
          Play: {
            Playlist: [
              "00000000-0000-4000-8000-000000000002",
              {
                draft_or_live: "Draft",
                is_student: true,
              },
            ],
          },
        },
      },
      url: "/asset/play/playlist/00000000-0000-4000-8000-000000000002?draft_or_live=draft&is_student=true",
    },
    roundTrips: true,
  },
  {
    variant: "Asset.Play.Course(None)",
    route: {
      Asset: {
        Play: {
          Course: [
            "00000000-0000-4000-8000-000000000004",
            null,
            {
              draft_or_live: "Live",
              is_student: false,
            },
          ],
        },
      },
    },
    url: "/asset/play/course/00000000-0000-4000-8000-000000000004?draft_or_live=live&is_student=false",
    fromUrl: {
      route: {
        Asset: {
          Play: {
            Course: [
              "00000000-0000-4000-8000-000000000004",
              null,
              {
                draft_or_live: "Live",
                is_student: false,
              },
            ],
          },
        },
      },
      url: "/asset/play/course/00000000-0000-4000-8000-000000000004?draft_or_live=live&is_student=false",
    },
    roundTrips: true,
  },
  {
    variant: "Asset.Play.Course(unit)",
    route: {
      Asset: {
        Play: {
          Course: [
            "00000000-0000-4000-8000-000000000004",
            "00000000-0000-4000-8000-000000000005",
            {
              draft_or_live: "Draft",
              is_student: false,
            },
          ],
        },
      },
    },
    url: "/asset/play/course/00000000-0000-4000-8000-000000000004/unit/00000000-0000-4000-8000-000000000005?draft_or_live=draft&is_student=false",
    fromUrl: {
      route: {
        Asset: {
          Play: {
            Course: [
              "00000000-0000-4000-8000-000000000004",
              "00000000-0000-4000-8000-000000000005",
              {
                draft_or_live: "Draft",
                is_student: false,
              },
            ],
          },
        },
      },
      url: "/asset/play/course/00000000-0000-4000-8000-000000000004/unit/00000000-0000-4000-8000-000000000005?draft_or_live=draft&is_student=false",
    },
    roundTrips: true,
  },
  {
    variant: "Module.Edit(Cover,jig)",
    route: {
      Module: {
        Edit: [
          "Cover",
          {
            JigId: "00000000-0000-4000-8000-000000000001",
          },
          "00000000-0000-4000-8000-00000000000d",
        ],
      },
    },
    url: "/module/cover/edit/jig/00000000-0000-4000-8000-000000000001/00000000-0000-4000-8000-00000000000d",
    fromUrl: {
      route: {
        Module: {
          Edit: [
            "Cover",
            {
              JigId: "00000000-0000-4000-8000-000000000001",
            },
            "00000000-0000-4000-8000-00000000000d",
          ],
        },
      },
      url: "/module/cover/edit/jig/00000000-0000-4000-8000-000000000001/00000000-0000-4000-8000-00000000000d",
    },
    roundTrips: true,
  },
  {
    variant: "Module.Play(Cover,jig)",
    route: {
      Module: {
        Play: [
          "Cover",
          {
            JigId: "00000000-0000-4000-8000-000000000001",
          },
          "00000000-0000-4000-8000-00000000000d",
        ],
      },
    },
    url: "/module/cover/play/jig/00000000-0000-4000-8000-000000000001/00000000-0000-4000-8000-00000000000d",
    fromUrl: {
      route: {
        Module: {
          Play: [
            "Cover",
            {
              JigId: "00000000-0000-4000-8000-000000000001",
            },
            "00000000-0000-4000-8000-00000000000d",
          ],
        },
      },
      url: "/module/cover/play/jig/00000000-0000-4000-8000-000000000001/00000000-0000-4000-8000-00000000000d",
    },
    roundTrips: true,
  },
  {
    variant: "Module.Edit(Flashcards,jig)",
    route: {
      Module: {
        Edit: [
          "Flashcards",
          {
            JigId: "00000000-0000-4000-8000-000000000001",
          },
          "00000000-0000-4000-8000-00000000000d",
        ],
      },
    },
    url: "/module/flashcards/edit/jig/00000000-0000-4000-8000-000000000001/00000000-0000-4000-8000-00000000000d",
    fromUrl: {
      route: {
        Module: {
          Edit: [
            "Flashcards",
            {
              JigId: "00000000-0000-4000-8000-000000000001",
            },
            "00000000-0000-4000-8000-00000000000d",
          ],
        },
      },
      url: "/module/flashcards/edit/jig/00000000-0000-4000-8000-000000000001/00000000-0000-4000-8000-00000000000d",
    },
    roundTrips: true,
  },
  {
    variant: "Module.Play(Flashcards,jig)",
    route: {
      Module: {
        Play: [
          "Flashcards",
          {
            JigId: "00000000-0000-4000-8000-000000000001",
          },
          "00000000-0000-4000-8000-00000000000d",
        ],
      },
    },
    url: "/module/flashcards/play/jig/00000000-0000-4000-8000-000000000001/00000000-0000-4000-8000-00000000000d",
    fromUrl: {
      route: {
        Module: {
          Play: [
            "Flashcards",
            {
              JigId: "00000000-0000-4000-8000-000000000001",
            },
            "00000000-0000-4000-8000-00000000000d",
          ],
        },
      },
      url: "/module/flashcards/play/jig/00000000-0000-4000-8000-000000000001/00000000-0000-4000-8000-00000000000d",
    },
    roundTrips: true,
  },
  {
    variant: "Module.Edit(Matching,jig)",
    route: {
      Module: {
        Edit: [
          "Matching",
          {
            JigId: "00000000-0000-4000-8000-000000000001",
          },
          "00000000-0000-4000-8000-00000000000d",
        ],
      },
    },
    url: "/module/matching/edit/jig/00000000-0000-4000-8000-000000000001/00000000-0000-4000-8000-00000000000d",
    fromUrl: {
      route: {
        Module: {
          Edit: [
            "Matching",
            {
              JigId: "00000000-0000-4000-8000-000000000001",
            },
            "00000000-0000-4000-8000-00000000000d",
          ],
        },
      },
      url: "/module/matching/edit/jig/00000000-0000-4000-8000-000000000001/00000000-0000-4000-8000-00000000000d",
    },
    roundTrips: true,
  },
  {
    variant: "Module.Play(Matching,jig)",
    route: {
      Module: {
        Play: [
          "Matching",
          {
            JigId: "00000000-0000-4000-8000-000000000001",
          },
          "00000000-0000-4000-8000-00000000000d",
        ],
      },
    },
    url: "/module/matching/play/jig/00000000-0000-4000-8000-000000000001/00000000-0000-4000-8000-00000000000d",
    fromUrl: {
      route: {
        Module: {
          Play: [
            "Matching",
            {
              JigId: "00000000-0000-4000-8000-000000000001",
            },
            "00000000-0000-4000-8000-00000000000d",
          ],
        },
      },
      url: "/module/matching/play/jig/00000000-0000-4000-8000-000000000001/00000000-0000-4000-8000-00000000000d",
    },
    roundTrips: true,
  },
  {
    variant: "Module.Edit(Memory,jig)",
    route: {
      Module: {
        Edit: [
          "Memory",
          {
            JigId: "00000000-0000-4000-8000-000000000001",
          },
          "00000000-0000-4000-8000-00000000000d",
        ],
      },
    },
    url: "/module/memory/edit/jig/00000000-0000-4000-8000-000000000001/00000000-0000-4000-8000-00000000000d",
    fromUrl: {
      route: {
        Module: {
          Edit: [
            "Memory",
            {
              JigId: "00000000-0000-4000-8000-000000000001",
            },
            "00000000-0000-4000-8000-00000000000d",
          ],
        },
      },
      url: "/module/memory/edit/jig/00000000-0000-4000-8000-000000000001/00000000-0000-4000-8000-00000000000d",
    },
    roundTrips: true,
  },
  {
    variant: "Module.Play(Memory,jig)",
    route: {
      Module: {
        Play: [
          "Memory",
          {
            JigId: "00000000-0000-4000-8000-000000000001",
          },
          "00000000-0000-4000-8000-00000000000d",
        ],
      },
    },
    url: "/module/memory/play/jig/00000000-0000-4000-8000-000000000001/00000000-0000-4000-8000-00000000000d",
    fromUrl: {
      route: {
        Module: {
          Play: [
            "Memory",
            {
              JigId: "00000000-0000-4000-8000-000000000001",
            },
            "00000000-0000-4000-8000-00000000000d",
          ],
        },
      },
      url: "/module/memory/play/jig/00000000-0000-4000-8000-000000000001/00000000-0000-4000-8000-00000000000d",
    },
    roundTrips: true,
  },
  {
    variant: "Module.Edit(Poster,jig)",
    route: {
      Module: {
        Edit: [
          "Poster",
          {
            JigId: "00000000-0000-4000-8000-000000000001",
          },
          "00000000-0000-4000-8000-00000000000d",
        ],
      },
    },
    url: "/module/poster/edit/jig/00000000-0000-4000-8000-000000000001/00000000-0000-4000-8000-00000000000d",
    fromUrl: {
      route: {
        Module: {
          Edit: [
            "Poster",
            {
              JigId: "00000000-0000-4000-8000-000000000001",
            },
            "00000000-0000-4000-8000-00000000000d",
          ],
        },
      },
      url: "/module/poster/edit/jig/00000000-0000-4000-8000-000000000001/00000000-0000-4000-8000-00000000000d",
    },
    roundTrips: true,
  },
  {
    variant: "Module.Play(Poster,jig)",
    route: {
      Module: {
        Play: [
          "Poster",
          {
            JigId: "00000000-0000-4000-8000-000000000001",
          },
          "00000000-0000-4000-8000-00000000000d",
        ],
      },
    },
    url: "/module/poster/play/jig/00000000-0000-4000-8000-000000000001/00000000-0000-4000-8000-00000000000d",
    fromUrl: {
      route: {
        Module: {
          Play: [
            "Poster",
            {
              JigId: "00000000-0000-4000-8000-000000000001",
            },
            "00000000-0000-4000-8000-00000000000d",
          ],
        },
      },
      url: "/module/poster/play/jig/00000000-0000-4000-8000-000000000001/00000000-0000-4000-8000-00000000000d",
    },
    roundTrips: true,
  },
  {
    variant: "Module.Edit(TappingBoard,jig)",
    route: {
      Module: {
        Edit: [
          "TappingBoard",
          {
            JigId: "00000000-0000-4000-8000-000000000001",
          },
          "00000000-0000-4000-8000-00000000000d",
        ],
      },
    },
    url: "/module/tapping-board/edit/jig/00000000-0000-4000-8000-000000000001/00000000-0000-4000-8000-00000000000d",
    fromUrl: {
      route: {
        Module: {
          Edit: [
            "TappingBoard",
            {
              JigId: "00000000-0000-4000-8000-000000000001",
            },
            "00000000-0000-4000-8000-00000000000d",
          ],
        },
      },
      url: "/module/tapping-board/edit/jig/00000000-0000-4000-8000-000000000001/00000000-0000-4000-8000-00000000000d",
    },
    roundTrips: true,
  },
  {
    variant: "Module.Play(TappingBoard,jig)",
    route: {
      Module: {
        Play: [
          "TappingBoard",
          {
            JigId: "00000000-0000-4000-8000-000000000001",
          },
          "00000000-0000-4000-8000-00000000000d",
        ],
      },
    },
    url: "/module/tapping-board/play/jig/00000000-0000-4000-8000-000000000001/00000000-0000-4000-8000-00000000000d",
    fromUrl: {
      route: {
        Module: {
          Play: [
            "TappingBoard",
            {
              JigId: "00000000-0000-4000-8000-000000000001",
            },
            "00000000-0000-4000-8000-00000000000d",
          ],
        },
      },
      url: "/module/tapping-board/play/jig/00000000-0000-4000-8000-000000000001/00000000-0000-4000-8000-00000000000d",
    },
    roundTrips: true,
  },
  {
    variant: "Module.Edit(Tracing,jig)",
    route: {
      Module: {
        Edit: [
          "Tracing",
          {
            JigId: "00000000-0000-4000-8000-000000000001",
          },
          "00000000-0000-4000-8000-00000000000d",
        ],
      },
    },
    url: "/module/tracing/edit/jig/00000000-0000-4000-8000-000000000001/00000000-0000-4000-8000-00000000000d",
    fromUrl: {
      route: {
        Module: {
          Edit: [
            "Tracing",
            {
              JigId: "00000000-0000-4000-8000-000000000001",
            },
            "00000000-0000-4000-8000-00000000000d",
          ],
        },
      },
      url: "/module/tracing/edit/jig/00000000-0000-4000-8000-000000000001/00000000-0000-4000-8000-00000000000d",
    },
    roundTrips: true,
  },
  {
    variant: "Module.Play(Tracing,jig)",
    route: {
      Module: {
        Play: [
          "Tracing",
          {
            JigId: "00000000-0000-4000-8000-000000000001",
          },
          "00000000-0000-4000-8000-00000000000d",
        ],
      },
    },
    url: "/module/tracing/play/jig/00000000-0000-4000-8000-000000000001/00000000-0000-4000-8000-00000000000d",
    fromUrl: {
      route: {
        Module: {
          Play: [
            "Tracing",
            {
              JigId: "00000000-0000-4000-8000-000000000001",
            },
            "00000000-0000-4000-8000-00000000000d",
          ],
        },
      },
      url: "/module/tracing/play/jig/00000000-0000-4000-8000-000000000001/00000000-0000-4000-8000-00000000000d",
    },
    roundTrips: true,
  },
  {
    variant: "Module.Edit(Video,jig)",
    route: {
      Module: {
        Edit: [
          "Video",
          {
            JigId: "00000000-0000-4000-8000-000000000001",
          },
          "00000000-0000-4000-8000-00000000000d",
        ],
      },
    },
    url: "/module/video/edit/jig/00000000-0000-4000-8000-000000000001/00000000-0000-4000-8000-00000000000d",
    fromUrl: {
      route: {
        Module: {
          Edit: [
            "Video",
            {
              JigId: "00000000-0000-4000-8000-000000000001",
            },
            "00000000-0000-4000-8000-00000000000d",
          ],
        },
      },
      url: "/module/video/edit/jig/00000000-0000-4000-8000-000000000001/00000000-0000-4000-8000-00000000000d",
    },
    roundTrips: true,
  },
  {
    variant: "Module.Play(Video,jig)",
    route: {
      Module: {
        Play: [
          "Video",
          {
            JigId: "00000000-0000-4000-8000-000000000001",
          },
          "00000000-0000-4000-8000-00000000000d",
        ],
      },
    },
    url: "/module/video/play/jig/00000000-0000-4000-8000-000000000001/00000000-0000-4000-8000-00000000000d",
    fromUrl: {
      route: {
        Module: {
          Play: [
            "Video",
            {
              JigId: "00000000-0000-4000-8000-000000000001",
            },
            "00000000-0000-4000-8000-00000000000d",
          ],
        },
      },
      url: "/module/video/play/jig/00000000-0000-4000-8000-000000000001/00000000-0000-4000-8000-00000000000d",
    },
    roundTrips: true,
  },
  {
    variant: "Module.Edit(CardQuiz,jig)",
    route: {
      Module: {
        Edit: [
          "CardQuiz",
          {
            JigId: "00000000-0000-4000-8000-000000000001",
          },
          "00000000-0000-4000-8000-00000000000d",
        ],
      },
    },
    url: "/module/card-quiz/edit/jig/00000000-0000-4000-8000-000000000001/00000000-0000-4000-8000-00000000000d",
    fromUrl: {
      route: {
        Module: {
          Edit: [
            "CardQuiz",
            {
              JigId: "00000000-0000-4000-8000-000000000001",
            },
            "00000000-0000-4000-8000-00000000000d",
          ],
        },
      },
      url: "/module/card-quiz/edit/jig/00000000-0000-4000-8000-000000000001/00000000-0000-4000-8000-00000000000d",
    },
    roundTrips: true,
  },
  {
    variant: "Module.Play(CardQuiz,jig)",
    route: {
      Module: {
        Play: [
          "CardQuiz",
          {
            JigId: "00000000-0000-4000-8000-000000000001",
          },
          "00000000-0000-4000-8000-00000000000d",
        ],
      },
    },
    url: "/module/card-quiz/play/jig/00000000-0000-4000-8000-000000000001/00000000-0000-4000-8000-00000000000d",
    fromUrl: {
      route: {
        Module: {
          Play: [
            "CardQuiz",
            {
              JigId: "00000000-0000-4000-8000-000000000001",
            },
            "00000000-0000-4000-8000-00000000000d",
          ],
        },
      },
      url: "/module/card-quiz/play/jig/00000000-0000-4000-8000-000000000001/00000000-0000-4000-8000-00000000000d",
    },
    roundTrips: true,
  },
  {
    variant: "Module.Edit(DragDrop,jig)",
    route: {
      Module: {
        Edit: [
          "DragDrop",
          {
            JigId: "00000000-0000-4000-8000-000000000001",
          },
          "00000000-0000-4000-8000-00000000000d",
        ],
      },
    },
    url: "/module/drag-drop/edit/jig/00000000-0000-4000-8000-000000000001/00000000-0000-4000-8000-00000000000d",
    fromUrl: {
      route: {
        Module: {
          Edit: [
            "DragDrop",
            {
              JigId: "00000000-0000-4000-8000-000000000001",
            },
            "00000000-0000-4000-8000-00000000000d",
          ],
        },
      },
      url: "/module/drag-drop/edit/jig/00000000-0000-4000-8000-000000000001/00000000-0000-4000-8000-00000000000d",
    },
    roundTrips: true,
  },
  {
    variant: "Module.Play(DragDrop,jig)",
    route: {
      Module: {
        Play: [
          "DragDrop",
          {
            JigId: "00000000-0000-4000-8000-000000000001",
          },
          "00000000-0000-4000-8000-00000000000d",
        ],
      },
    },
    url: "/module/drag-drop/play/jig/00000000-0000-4000-8000-000000000001/00000000-0000-4000-8000-00000000000d",
    fromUrl: {
      route: {
        Module: {
          Play: [
            "DragDrop",
            {
              JigId: "00000000-0000-4000-8000-000000000001",
            },
            "00000000-0000-4000-8000-00000000000d",
          ],
        },
      },
      url: "/module/drag-drop/play/jig/00000000-0000-4000-8000-000000000001/00000000-0000-4000-8000-00000000000d",
    },
    roundTrips: true,
  },
  {
    variant: "Module.Edit(Legacy,jig)",
    route: {
      Module: {
        Edit: [
          "Legacy",
          {
            JigId: "00000000-0000-4000-8000-000000000001",
          },
          "00000000-0000-4000-8000-00000000000d",
        ],
      },
    },
    url: "/module/legacy/edit/jig/00000000-0000-4000-8000-000000000001/00000000-0000-4000-8000-00000000000d",
    fromUrl: {
      route: {
        Module: {
          Edit: [
            "Legacy",
            {
              JigId: "00000000-0000-4000-8000-000000000001",
            },
            "00000000-0000-4000-8000-00000000000d",
          ],
        },
      },
      url: "/module/legacy/edit/jig/00000000-0000-4000-8000-000000000001/00000000-0000-4000-8000-00000000000d",
    },
    roundTrips: true,
  },
  {
    variant: "Module.Play(Legacy,jig)",
    route: {
      Module: {
        Play: [
          "Legacy",
          {
            JigId: "00000000-0000-4000-8000-000000000001",
          },
          "00000000-0000-4000-8000-00000000000d",
        ],
      },
    },
    url: "/module/legacy/play/jig/00000000-0000-4000-8000-000000000001/00000000-0000-4000-8000-00000000000d",
    fromUrl: {
      route: {
        Module: {
          Play: [
            "Legacy",
            {
              JigId: "00000000-0000-4000-8000-000000000001",
            },
            "00000000-0000-4000-8000-00000000000d",
          ],
        },
      },
      url: "/module/legacy/play/jig/00000000-0000-4000-8000-000000000001/00000000-0000-4000-8000-00000000000d",
    },
    roundTrips: true,
  },
  {
    variant: "Module.Edit(ResourceCover,jig)",
    route: {
      Module: {
        Edit: [
          "ResourceCover",
          {
            JigId: "00000000-0000-4000-8000-000000000001",
          },
          "00000000-0000-4000-8000-00000000000d",
        ],
      },
    },
    url: "/module/resource-cover/edit/jig/00000000-0000-4000-8000-000000000001/00000000-0000-4000-8000-00000000000d",
    fromUrl: {
      route: {
        Module: {
          Edit: [
            "ResourceCover",
            {
              JigId: "00000000-0000-4000-8000-000000000001",
            },
            "00000000-0000-4000-8000-00000000000d",
          ],
        },
      },
      url: "/module/resource-cover/edit/jig/00000000-0000-4000-8000-000000000001/00000000-0000-4000-8000-00000000000d",
    },
    roundTrips: true,
  },
  {
    variant: "Module.Play(ResourceCover,jig)",
    route: {
      Module: {
        Play: [
          "ResourceCover",
          {
            JigId: "00000000-0000-4000-8000-000000000001",
          },
          "00000000-0000-4000-8000-00000000000d",
        ],
      },
    },
    url: "/module/resource-cover/play/jig/00000000-0000-4000-8000-000000000001/00000000-0000-4000-8000-00000000000d",
    fromUrl: {
      route: {
        Module: {
          Play: [
            "ResourceCover",
            {
              JigId: "00000000-0000-4000-8000-000000000001",
            },
            "00000000-0000-4000-8000-00000000000d",
          ],
        },
      },
      url: "/module/resource-cover/play/jig/00000000-0000-4000-8000-000000000001/00000000-0000-4000-8000-00000000000d",
    },
    roundTrips: true,
  },
  {
    variant: "Module.Edit(FindAnswer,jig)",
    route: {
      Module: {
        Edit: [
          "FindAnswer",
          {
            JigId: "00000000-0000-4000-8000-000000000001",
          },
          "00000000-0000-4000-8000-00000000000d",
        ],
      },
    },
    url: "/module/find-answer/edit/jig/00000000-0000-4000-8000-000000000001/00000000-0000-4000-8000-00000000000d",
    fromUrl: {
      route: {
        Module: {
          Edit: [
            "FindAnswer",
            {
              JigId: "00000000-0000-4000-8000-000000000001",
            },
            "00000000-0000-4000-8000-00000000000d",
          ],
        },
      },
      url: "/module/find-answer/edit/jig/00000000-0000-4000-8000-000000000001/00000000-0000-4000-8000-00000000000d",
    },
    roundTrips: true,
  },
  {
    variant: "Module.Play(FindAnswer,jig)",
    route: {
      Module: {
        Play: [
          "FindAnswer",
          {
            JigId: "00000000-0000-4000-8000-000000000001",
          },
          "00000000-0000-4000-8000-00000000000d",
        ],
      },
    },
    url: "/module/find-answer/play/jig/00000000-0000-4000-8000-000000000001/00000000-0000-4000-8000-00000000000d",
    fromUrl: {
      route: {
        Module: {
          Play: [
            "FindAnswer",
            {
              JigId: "00000000-0000-4000-8000-000000000001",
            },
            "00000000-0000-4000-8000-00000000000d",
          ],
        },
      },
      url: "/module/find-answer/play/jig/00000000-0000-4000-8000-000000000001/00000000-0000-4000-8000-00000000000d",
    },
    roundTrips: true,
  },
  {
    variant: "Module.Edit(Embed,jig)",
    route: {
      Module: {
        Edit: [
          "Embed",
          {
            JigId: "00000000-0000-4000-8000-000000000001",
          },
          "00000000-0000-4000-8000-00000000000d",
        ],
      },
    },
    url: "/module/embed/edit/jig/00000000-0000-4000-8000-000000000001/00000000-0000-4000-8000-00000000000d",
    fromUrl: {
      route: {
        Module: {
          Edit: [
            "Embed",
            {
              JigId: "00000000-0000-4000-8000-000000000001",
            },
            "00000000-0000-4000-8000-00000000000d",
          ],
        },
      },
      url: "/module/embed/edit/jig/00000000-0000-4000-8000-000000000001/00000000-0000-4000-8000-00000000000d",
    },
    roundTrips: true,
  },
  {
    variant: "Module.Play(Embed,jig)",
    route: {
      Module: {
        Play: [
          "Embed",
          {
            JigId: "00000000-0000-4000-8000-000000000001",
          },
          "00000000-0000-4000-8000-00000000000d",
        ],
      },
    },
    url: "/module/embed/play/jig/00000000-0000-4000-8000-000000000001/00000000-0000-4000-8000-00000000000d",
    fromUrl: {
      route: {
        Module: {
          Play: [
            "Embed",
            {
              JigId: "00000000-0000-4000-8000-000000000001",
            },
            "00000000-0000-4000-8000-00000000000d",
          ],
        },
      },
      url: "/module/embed/play/jig/00000000-0000-4000-8000-000000000001/00000000-0000-4000-8000-00000000000d",
    },
    roundTrips: true,
  },
  {
    variant: "Module.Edit(WordPuzzles,jig)",
    route: {
      Module: {
        Edit: [
          "WordPuzzles",
          {
            JigId: "00000000-0000-4000-8000-000000000001",
          },
          "00000000-0000-4000-8000-00000000000d",
        ],
      },
    },
    url: "/module/word-puzzles/edit/jig/00000000-0000-4000-8000-000000000001/00000000-0000-4000-8000-00000000000d",
    fromUrl: {
      route: {
        Module: {
          Edit: [
            "WordPuzzles",
            {
              JigId: "00000000-0000-4000-8000-000000000001",
            },
            "00000000-0000-4000-8000-00000000000d",
          ],
        },
      },
      url: "/module/word-puzzles/edit/jig/00000000-0000-4000-8000-000000000001/00000000-0000-4000-8000-00000000000d",
    },
    roundTrips: true,
  },
  {
    variant: "Module.Play(WordPuzzles,jig)",
    route: {
      Module: {
        Play: [
          "WordPuzzles",
          {
            JigId: "00000000-0000-4000-8000-000000000001",
          },
          "00000000-0000-4000-8000-00000000000d",
        ],
      },
    },
    url: "/module/word-puzzles/play/jig/00000000-0000-4000-8000-000000000001/00000000-0000-4000-8000-00000000000d",
    fromUrl: {
      route: {
        Module: {
          Play: [
            "WordPuzzles",
            {
              JigId: "00000000-0000-4000-8000-000000000001",
            },
            "00000000-0000-4000-8000-00000000000d",
          ],
        },
      },
      url: "/module/word-puzzles/play/jig/00000000-0000-4000-8000-000000000001/00000000-0000-4000-8000-00000000000d",
    },
    roundTrips: true,
  },
  {
    variant: "Module.Edit(Cover,playlist)",
    route: {
      Module: {
        Edit: [
          "Cover",
          {
            PlaylistId: "00000000-0000-4000-8000-000000000002",
          },
          "00000000-0000-4000-8000-00000000000d",
        ],
      },
    },
    url: "/module/cover/edit/playlist/00000000-0000-4000-8000-000000000002/00000000-0000-4000-8000-00000000000d",
    fromUrl: {
      route: {
        Module: {
          Edit: [
            "Cover",
            {
              PlaylistId: "00000000-0000-4000-8000-000000000002",
            },
            "00000000-0000-4000-8000-00000000000d",
          ],
        },
      },
      url: "/module/cover/edit/playlist/00000000-0000-4000-8000-000000000002/00000000-0000-4000-8000-00000000000d",
    },
    roundTrips: true,
  },
  {
    variant: "Module.Play(Cover,playlist)",
    route: {
      Module: {
        Play: [
          "Cover",
          {
            PlaylistId: "00000000-0000-4000-8000-000000000002",
          },
          "00000000-0000-4000-8000-00000000000d",
        ],
      },
    },
    url: "/module/cover/play/playlist/00000000-0000-4000-8000-000000000002/00000000-0000-4000-8000-00000000000d",
    fromUrl: {
      route: {
        Module: {
          Play: [
            "Cover",
            {
              PlaylistId: "00000000-0000-4000-8000-000000000002",
            },
            "00000000-0000-4000-8000-00000000000d",
          ],
        },
      },
      url: "/module/cover/play/playlist/00000000-0000-4000-8000-000000000002/00000000-0000-4000-8000-00000000000d",
    },
    roundTrips: true,
  },
  {
    variant: "Module.Edit(Cover,resource)",
    route: {
      Module: {
        Edit: [
          "Cover",
          {
            ResourceId: "00000000-0000-4000-8000-000000000003",
          },
          "00000000-0000-4000-8000-00000000000d",
        ],
      },
    },
    url: "/module/cover/edit/resource/00000000-0000-4000-8000-000000000003/00000000-0000-4000-8000-00000000000d",
    fromUrl: {
      route: {
        Module: {
          Edit: [
            "Cover",
            {
              ResourceId: "00000000-0000-4000-8000-000000000003",
            },
            "00000000-0000-4000-8000-00000000000d",
          ],
        },
      },
      url: "/module/cover/edit/resource/00000000-0000-4000-8000-000000000003/00000000-0000-4000-8000-00000000000d",
    },
    roundTrips: true,
  },
  {
    variant: "Module.Play(Cover,resource)",
    route: {
      Module: {
        Play: [
          "Cover",
          {
            ResourceId: "00000000-0000-4000-8000-000000000003",
          },
          "00000000-0000-4000-8000-00000000000d",
        ],
      },
    },
    url: "/module/cover/play/resource/00000000-0000-4000-8000-000000000003/00000000-0000-4000-8000-00000000000d",
    fromUrl: {
      route: {
        Module: {
          Play: [
            "Cover",
            {
              ResourceId: "00000000-0000-4000-8000-000000000003",
            },
            "00000000-0000-4000-8000-00000000000d",
          ],
        },
      },
      url: "/module/cover/play/resource/00000000-0000-4000-8000-000000000003/00000000-0000-4000-8000-00000000000d",
    },
    roundTrips: true,
  },
  {
    variant: "Module.Edit(Cover,course)",
    route: {
      Module: {
        Edit: [
          "Cover",
          {
            CourseId: "00000000-0000-4000-8000-000000000004",
          },
          "00000000-0000-4000-8000-00000000000d",
        ],
      },
    },
    url: "/module/cover/edit/course/00000000-0000-4000-8000-000000000004/00000000-0000-4000-8000-00000000000d",
    fromUrl: {
      route: {
        Module: {
          Edit: [
            "Cover",
            {
              CourseId: "00000000-0000-4000-8000-000000000004",
            },
            "00000000-0000-4000-8000-00000000000d",
          ],
        },
      },
      url: "/module/cover/edit/course/00000000-0000-4000-8000-000000000004/00000000-0000-4000-8000-00000000000d",
    },
    roundTrips: true,
  },
  {
    variant: "Module.Play(Cover,course)",
    route: {
      Module: {
        Play: [
          "Cover",
          {
            CourseId: "00000000-0000-4000-8000-000000000004",
          },
          "00000000-0000-4000-8000-00000000000d",
        ],
      },
    },
    url: "/module/cover/play/course/00000000-0000-4000-8000-000000000004/00000000-0000-4000-8000-00000000000d",
    fromUrl: {
      route: {
        Module: {
          Play: [
            "Cover",
            {
              CourseId: "00000000-0000-4000-8000-000000000004",
            },
            "00000000-0000-4000-8000-00000000000d",
          ],
        },
      },
      url: "/module/cover/play/course/00000000-0000-4000-8000-000000000004/00000000-0000-4000-8000-00000000000d",
    },
    roundTrips: true,
  },
  {
    variant: "User.Subscribe1(IndividualBasicMonthly)",
    route: {
      User: {
        Subscribe1: [
          "IndividualBasicMonthly",
          null,
        ],
      },
    },
    url: "/user/subscribe-1/individual-basic-monthly",
    fromUrl: {
      route: {
        User: {
          Subscribe1: [
            "IndividualBasicMonthly",
            null,
          ],
        },
      },
      url: "/user/subscribe-1/individual-basic-monthly",
    },
    roundTrips: true,
  },
  {
    variant: "User.SchoolStart(IndividualBasicMonthly)",
    route: {
      User: {
        SchoolStart: [
          "IndividualBasicMonthly",
          null,
        ],
      },
    },
    url: "/user/school-start/individual-basic-monthly",
    fromUrl: {
      route: {
        User: {
          SchoolStart: [
            "IndividualBasicMonthly",
            null,
          ],
        },
      },
      url: "/user/school-start/individual-basic-monthly",
    },
    roundTrips: true,
  },
  {
    variant: "User.Subscribe2(IndividualBasicMonthly)",
    route: {
      User: {
        Subscribe2: [
          "IndividualBasicMonthly",
          null,
          null,
        ],
      },
    },
    url: "/user/subscribe-2/individual-basic-monthly",
    fromUrl: {
      route: {
        User: {
          Subscribe2: [
            "IndividualBasicMonthly",
            null,
            null,
          ],
        },
      },
      url: "/user/subscribe-2/individual-basic-monthly",
    },
    roundTrips: true,
  },
  {
    variant: "User.Subscribe1(IndividualBasicAnnually)",
    route: {
      User: {
        Subscribe1: [
          "IndividualBasicAnnually",
          null,
        ],
      },
    },
    url: "/user/subscribe-1/individual-basic-annually",
    fromUrl: {
      route: {
        User: {
          Subscribe1: [
            "IndividualBasicAnnually",
            null,
          ],
        },
      },
      url: "/user/subscribe-1/individual-basic-annually",
    },
    roundTrips: true,
  },
  {
    variant: "User.SchoolStart(IndividualBasicAnnually)",
    route: {
      User: {
        SchoolStart: [
          "IndividualBasicAnnually",
          null,
        ],
      },
    },
    url: "/user/school-start/individual-basic-annually",
    fromUrl: {
      route: {
        User: {
          SchoolStart: [
            "IndividualBasicAnnually",
            null,
          ],
        },
      },
      url: "/user/school-start/individual-basic-annually",
    },
    roundTrips: true,
  },
  {
    variant: "User.Subscribe2(IndividualBasicAnnually)",
    route: {
      User: {
        Subscribe2: [
          "IndividualBasicAnnually",
          null,
          null,
        ],
      },
    },
    url: "/user/subscribe-2/individual-basic-annually",
    fromUrl: {
      route: {
        User: {
          Subscribe2: [
            "IndividualBasicAnnually",
            null,
            null,
          ],
        },
      },
      url: "/user/subscribe-2/individual-basic-annually",
    },
    roundTrips: true,
  },
  {
    variant: "User.Subscribe1(IndividualProMonthly)",
    route: {
      User: {
        Subscribe1: [
          "IndividualProMonthly",
          null,
        ],
      },
    },
    url: "/user/subscribe-1/individual-pro-monthly",
    fromUrl: {
      route: {
        User: {
          Subscribe1: [
            "IndividualProMonthly",
            null,
          ],
        },
      },
      url: "/user/subscribe-1/individual-pro-monthly",
    },
    roundTrips: true,
  },
  {
    variant: "User.SchoolStart(IndividualProMonthly)",
    route: {
      User: {
        SchoolStart: [
          "IndividualProMonthly",
          null,
        ],
      },
    },
    url: "/user/school-start/individual-pro-monthly",
    fromUrl: {
      route: {
        User: {
          SchoolStart: [
            "IndividualProMonthly",
            null,
          ],
        },
      },
      url: "/user/school-start/individual-pro-monthly",
    },
    roundTrips: true,
  },
  {
    variant: "User.Subscribe2(IndividualProMonthly)",
    route: {
      User: {
        Subscribe2: [
          "IndividualProMonthly",
          null,
          null,
        ],
      },
    },
    url: "/user/subscribe-2/individual-pro-monthly",
    fromUrl: {
      route: {
        User: {
          Subscribe2: [
            "IndividualProMonthly",
            null,
            null,
          ],
        },
      },
      url: "/user/subscribe-2/individual-pro-monthly",
    },
    roundTrips: true,
  },
  {
    variant: "User.Subscribe1(IndividualProAnnually)",
    route: {
      User: {
        Subscribe1: [
          "IndividualProAnnually",
          null,
        ],
      },
    },
    url: "/user/subscribe-1/individual-pro-annually",
    fromUrl: {
      route: {
        User: {
          Subscribe1: [
            "IndividualProAnnually",
            null,
          ],
        },
      },
      url: "/user/subscribe-1/individual-pro-annually",
    },
    roundTrips: true,
  },
  {
    variant: "User.SchoolStart(IndividualProAnnually)",
    route: {
      User: {
        SchoolStart: [
          "IndividualProAnnually",
          null,
        ],
      },
    },
    url: "/user/school-start/individual-pro-annually",
    fromUrl: {
      route: {
        User: {
          SchoolStart: [
            "IndividualProAnnually",
            null,
          ],
        },
      },
      url: "/user/school-start/individual-pro-annually",
    },
    roundTrips: true,
  },
  {
    variant: "User.Subscribe2(IndividualProAnnually)",
    route: {
      User: {
        Subscribe2: [
          "IndividualProAnnually",
          null,
          null,
        ],
      },
    },
    url: "/user/subscribe-2/individual-pro-annually",
    fromUrl: {
      route: {
        User: {
          Subscribe2: [
            "IndividualProAnnually",
            null,
            null,
          ],
        },
      },
      url: "/user/subscribe-2/individual-pro-annually",
    },
    roundTrips: true,
  },
  {
    variant: "User.Subscribe1(SchoolLevel1Monthly)",
    route: {
      User: {
        Subscribe1: [
          "SchoolLevel1Monthly",
          null,
        ],
      },
    },
    url: "/user/subscribe-1/school-level-1-monthly",
    fromUrl: {
      route: {
        User: {
          Subscribe1: [
            "SchoolLevel1Monthly",
            null,
          ],
        },
      },
      url: "/user/subscribe-1/school-level-1-monthly",
    },
    roundTrips: true,
  },
  {
    variant: "User.SchoolStart(SchoolLevel1Monthly)",
    route: {
      User: {
        SchoolStart: [
          "SchoolLevel1Monthly",
          null,
        ],
      },
    },
    url: "/user/school-start/school-level-1-monthly",
    fromUrl: {
      route: {
        User: {
          SchoolStart: [
            "SchoolLevel1Monthly",
            null,
          ],
        },
      },
      url: "/user/school-start/school-level-1-monthly",
    },
    roundTrips: true,
  },
  {
    variant: "User.Subscribe2(SchoolLevel1Monthly)",
    route: {
      User: {
        Subscribe2: [
          "SchoolLevel1Monthly",
          null,
          null,
        ],
      },
    },
    url: "/user/subscribe-2/school-level-1-monthly",
    fromUrl: {
      route: {
        User: {
          Subscribe2: [
            "SchoolLevel1Monthly",
            null,
            null,
          ],
        },
      },
      url: "/user/subscribe-2/school-level-1-monthly",
    },
    roundTrips: true,
  },
  {
    variant: "User.Subscribe1(SchoolLevel2Monthly)",
    route: {
      User: {
        Subscribe1: [
          "SchoolLevel2Monthly",
          null,
        ],
      },
    },
    url: "/user/subscribe-1/school-level-2-monthly",
    fromUrl: {
      route: {
        User: {
          Subscribe1: [
            "SchoolLevel2Monthly",
            null,
          ],
        },
      },
      url: "/user/subscribe-1/school-level-2-monthly",
    },
    roundTrips: true,
  },
  {
    variant: "User.SchoolStart(SchoolLevel2Monthly)",
    route: {
      User: {
        SchoolStart: [
          "SchoolLevel2Monthly",
          null,
        ],
      },
    },
    url: "/user/school-start/school-level-2-monthly",
    fromUrl: {
      route: {
        User: {
          SchoolStart: [
            "SchoolLevel2Monthly",
            null,
          ],
        },
      },
      url: "/user/school-start/school-level-2-monthly",
    },
    roundTrips: true,
  },
  {
    variant: "User.Subscribe2(SchoolLevel2Monthly)",
    route: {
      User: {
        Subscribe2: [
          "SchoolLevel2Monthly",
          null,
          null,
        ],
      },
    },
    url: "/user/subscribe-2/school-level-2-monthly",
    fromUrl: {
      route: {
        User: {
          Subscribe2: [
            "SchoolLevel2Monthly",
            null,
            null,
          ],
        },
      },
      url: "/user/subscribe-2/school-level-2-monthly",
    },
    roundTrips: true,
  },
  {
    variant: "User.Subscribe1(SchoolLevel3Monthly)",
    route: {
      User: {
        Subscribe1: [
          "SchoolLevel3Monthly",
          null,
        ],
      },
    },
    url: "/user/subscribe-1/school-level-3-monthly",
    fromUrl: {
      route: {
        User: {
          Subscribe1: [
            "SchoolLevel3Monthly",
            null,
          ],
        },
      },
      url: "/user/subscribe-1/school-level-3-monthly",
    },
    roundTrips: true,
  },
  {
    variant: "User.SchoolStart(SchoolLevel3Monthly)",
    route: {
      User: {
        SchoolStart: [
          "SchoolLevel3Monthly",
          null,
        ],
      },
    },
    url: "/user/school-start/school-level-3-monthly",
    fromUrl: {
      route: {
        User: {
          SchoolStart: [
            "SchoolLevel3Monthly",
            null,
          ],
        },
      },
      url: "/user/school-start/school-level-3-monthly",
    },
    roundTrips: true,
  },
  {
    variant: "User.Subscribe2(SchoolLevel3Monthly)",
    route: {
      User: {
        Subscribe2: [
          "SchoolLevel3Monthly",
          null,
          null,
        ],
      },
    },
    url: "/user/subscribe-2/school-level-3-monthly",
    fromUrl: {
      route: {
        User: {
          Subscribe2: [
            "SchoolLevel3Monthly",
            null,
            null,
          ],
        },
      },
      url: "/user/subscribe-2/school-level-3-monthly",
    },
    roundTrips: true,
  },
  {
    variant: "User.Subscribe1(SchoolLevel4Monthly)",
    route: {
      User: {
        Subscribe1: [
          "SchoolLevel4Monthly",
          null,
        ],
      },
    },
    url: "/user/subscribe-1/school-level-4-monthly",
    fromUrl: {
      route: {
        User: {
          Subscribe1: [
            "SchoolLevel4Monthly",
            null,
          ],
        },
      },
      url: "/user/subscribe-1/school-level-4-monthly",
    },
    roundTrips: true,
  },
  {
    variant: "User.SchoolStart(SchoolLevel4Monthly)",
    route: {
      User: {
        SchoolStart: [
          "SchoolLevel4Monthly",
          null,
        ],
      },
    },
    url: "/user/school-start/school-level-4-monthly",
    fromUrl: {
      route: {
        User: {
          SchoolStart: [
            "SchoolLevel4Monthly",
            null,
          ],
        },
      },
      url: "/user/school-start/school-level-4-monthly",
    },
    roundTrips: true,
  },
  {
    variant: "User.Subscribe2(SchoolLevel4Monthly)",
    route: {
      User: {
        Subscribe2: [
          "SchoolLevel4Monthly",
          null,
          null,
        ],
      },
    },
    url: "/user/subscribe-2/school-level-4-monthly",
    fromUrl: {
      route: {
        User: {
          Subscribe2: [
            "SchoolLevel4Monthly",
            null,
            null,
          ],
        },
      },
      url: "/user/subscribe-2/school-level-4-monthly",
    },
    roundTrips: true,
  },
  {
    variant: "User.Subscribe1(SchoolUnlimitedMonthly)",
    route: {
      User: {
        Subscribe1: [
          "SchoolUnlimitedMonthly",
          null,
        ],
      },
    },
    url: "/user/subscribe-1/school-unlimited-monthly",
    fromUrl: {
      route: {
        User: {
          Subscribe1: [
            "SchoolUnlimitedMonthly",
            null,
          ],
        },
      },
      url: "/user/subscribe-1/school-unlimited-monthly",
    },
    roundTrips: true,
  },
  {
    variant: "User.SchoolStart(SchoolUnlimitedMonthly)",
    route: {
      User: {
        SchoolStart: [
          "SchoolUnlimitedMonthly",
          null,
        ],
      },
    },
    url: "/user/school-start/school-unlimited-monthly",
    fromUrl: {
      route: {
        User: {
          SchoolStart: [
            "SchoolUnlimitedMonthly",
            null,
          ],
        },
      },
      url: "/user/school-start/school-unlimited-monthly",
    },
    roundTrips: true,
  },
  {
    variant: "User.Subscribe2(SchoolUnlimitedMonthly)",
    route: {
      User: {
        Subscribe2: [
          "SchoolUnlimitedMonthly",
          null,
          null,
        ],
      },
    },
    url: "/user/subscribe-2/school-unlimited-monthly",
    fromUrl: {
      route: {
        User: {
          Subscribe2: [
            "SchoolUnlimitedMonthly",
            null,
            null,
          ],
        },
      },
      url: "/user/subscribe-2/school-unlimited-monthly",
    },
    roundTrips: true,
  },
  {
    variant: "User.Subscribe1(SchoolLevel1Annually)",
    route: {
      User: {
        Subscribe1: [
          "SchoolLevel1Annually",
          null,
        ],
      },
    },
    url: "/user/subscribe-1/school-level-1-annually",
    fromUrl: {
      route: {
        User: {
          Subscribe1: [
            "SchoolLevel1Annually",
            null,
          ],
        },
      },
      url: "/user/subscribe-1/school-level-1-annually",
    },
    roundTrips: true,
  },
  {
    variant: "User.SchoolStart(SchoolLevel1Annually)",
    route: {
      User: {
        SchoolStart: [
          "SchoolLevel1Annually",
          null,
        ],
      },
    },
    url: "/user/school-start/school-level-1-annually",
    fromUrl: {
      route: {
        User: {
          SchoolStart: [
            "SchoolLevel1Annually",
            null,
          ],
        },
      },
      url: "/user/school-start/school-level-1-annually",
    },
    roundTrips: true,
  },
  {
    variant: "User.Subscribe2(SchoolLevel1Annually)",
    route: {
      User: {
        Subscribe2: [
          "SchoolLevel1Annually",
          null,
          null,
        ],
      },
    },
    url: "/user/subscribe-2/school-level-1-annually",
    fromUrl: {
      route: {
        User: {
          Subscribe2: [
            "SchoolLevel1Annually",
            null,
            null,
          ],
        },
      },
      url: "/user/subscribe-2/school-level-1-annually",
    },
    roundTrips: true,
  },
  {
    variant: "User.Subscribe1(SchoolLevel2Annually)",
    route: {
      User: {
        Subscribe1: [
          "SchoolLevel2Annually",
          null,
        ],
      },
    },
    url: "/user/subscribe-1/school-level-2-annually",
    fromUrl: {
      route: {
        User: {
          Subscribe1: [
            "SchoolLevel2Annually",
            null,
          ],
        },
      },
      url: "/user/subscribe-1/school-level-2-annually",
    },
    roundTrips: true,
  },
  {
    variant: "User.SchoolStart(SchoolLevel2Annually)",
    route: {
      User: {
        SchoolStart: [
          "SchoolLevel2Annually",
          null,
        ],
      },
    },
    url: "/user/school-start/school-level-2-annually",
    fromUrl: {
      route: {
        User: {
          SchoolStart: [
            "SchoolLevel2Annually",
            null,
          ],
        },
      },
      url: "/user/school-start/school-level-2-annually",
    },
    roundTrips: true,
  },
  {
    variant: "User.Subscribe2(SchoolLevel2Annually)",
    route: {
      User: {
        Subscribe2: [
          "SchoolLevel2Annually",
          null,
          null,
        ],
      },
    },
    url: "/user/subscribe-2/school-level-2-annually",
    fromUrl: {
      route: {
        User: {
          Subscribe2: [
            "SchoolLevel2Annually",
            null,
            null,
          ],
        },
      },
      url: "/user/subscribe-2/school-level-2-annually",
    },
    roundTrips: true,
  },
  {
    variant: "User.Subscribe1(SchoolLevel3Annually)",
    route: {
      User: {
        Subscribe1: [
          "SchoolLevel3Annually",
          null,
        ],
      },
    },
    url: "/user/subscribe-1/school-level-3-annually",
    fromUrl: {
      route: {
        User: {
          Subscribe1: [
            "SchoolLevel3Annually",
            null,
          ],
        },
      },
      url: "/user/subscribe-1/school-level-3-annually",
    },
    roundTrips: true,
  },
  {
    variant: "User.SchoolStart(SchoolLevel3Annually)",
    route: {
      User: {
        SchoolStart: [
          "SchoolLevel3Annually",
          null,
        ],
      },
    },
    url: "/user/school-start/school-level-3-annually",
    fromUrl: {
      route: {
        User: {
          SchoolStart: [
            "SchoolLevel3Annually",
            null,
          ],
        },
      },
      url: "/user/school-start/school-level-3-annually",
    },
    roundTrips: true,
  },
  {
    variant: "User.Subscribe2(SchoolLevel3Annually)",
    route: {
      User: {
        Subscribe2: [
          "SchoolLevel3Annually",
          null,
          null,
        ],
      },
    },
    url: "/user/subscribe-2/school-level-3-annually",
    fromUrl: {
      route: {
        User: {
          Subscribe2: [
            "SchoolLevel3Annually",
            null,
            null,
          ],
        },
      },
      url: "/user/subscribe-2/school-level-3-annually",
    },
    roundTrips: true,
  },
  {
    variant: "User.Subscribe1(SchoolLevel4Annually)",
    route: {
      User: {
        Subscribe1: [
          "SchoolLevel4Annually",
          null,
        ],
      },
    },
    url: "/user/subscribe-1/school-level-4-annually",
    fromUrl: {
      route: {
        User: {
          Subscribe1: [
            "SchoolLevel4Annually",
            null,
          ],
        },
      },
      url: "/user/subscribe-1/school-level-4-annually",
    },
    roundTrips: true,
  },
  {
    variant: "User.SchoolStart(SchoolLevel4Annually)",
    route: {
      User: {
        SchoolStart: [
          "SchoolLevel4Annually",
          null,
        ],
      },
    },
    url: "/user/school-start/school-level-4-annually",
    fromUrl: {
      route: {
        User: {
          SchoolStart: [
            "SchoolLevel4Annually",
            null,
          ],
        },
      },
      url: "/user/school-start/school-level-4-annually",
    },
    roundTrips: true,
  },
  {
    variant: "User.Subscribe2(SchoolLevel4Annually)",
    route: {
      User: {
        Subscribe2: [
          "SchoolLevel4Annually",
          null,
          null,
        ],
      },
    },
    url: "/user/subscribe-2/school-level-4-annually",
    fromUrl: {
      route: {
        User: {
          Subscribe2: [
            "SchoolLevel4Annually",
            null,
            null,
          ],
        },
      },
      url: "/user/subscribe-2/school-level-4-annually",
    },
    roundTrips: true,
  },
  {
    variant: "User.Subscribe1(SchoolUnlimitedAnnually)",
    route: {
      User: {
        Subscribe1: [
          "SchoolUnlimitedAnnually",
          null,
        ],
      },
    },
    url: "/user/subscribe-1/school-unlimited-annually",
    fromUrl: {
      route: {
        User: {
          Subscribe1: [
            "SchoolUnlimitedAnnually",
            null,
          ],
        },
      },
      url: "/user/subscribe-1/school-unlimited-annually",
    },
    roundTrips: true,
  },
  {
    variant: "User.SchoolStart(SchoolUnlimitedAnnually)",
    route: {
      User: {
        SchoolStart: [
          "SchoolUnlimitedAnnually",
          null,
        ],
      },
    },
    url: "/user/school-start/school-unlimited-annually",
    fromUrl: {
      route: {
        User: {
          SchoolStart: [
            "SchoolUnlimitedAnnually",
            null,
          ],
        },
      },
      url: "/user/school-start/school-unlimited-annually",
    },
    roundTrips: true,
  },
  {
    variant: "User.Subscribe2(SchoolUnlimitedAnnually)",
    route: {
      User: {
        Subscribe2: [
          "SchoolUnlimitedAnnually",
          null,
          null,
        ],
      },
    },
    url: "/user/subscribe-2/school-unlimited-annually",
    fromUrl: {
      route: {
        User: {
          Subscribe2: [
            "SchoolUnlimitedAnnually",
            null,
            null,
          ],
        },
      },
      url: "/user/subscribe-2/school-unlimited-annually",
    },
    roundTrips: true,
  },
  {
    variant: "User.Subscribe2(processing)",
    route: {
      User: {
        Subscribe2: [
          "IndividualBasicMonthly",
          {
            setup_intent: "seti_2",
            setup_intent_client_secret: null,
            redirect_status: "Processing",
          },
          null,
        ],
      },
    },
    url: "/user/subscribe-2/individual-basic-monthly",
    fromUrl: {
      route: {
        User: {
          Subscribe2: [
            "IndividualBasicMonthly",
            null,
            null,
          ],
        },
      },
      url: "/user/subscribe-2/individual-basic-monthly",
    },
    roundTrips: false,
  },
  {
    variant: "User.Subscribe2(requires_payment_method)",
    route: {
      User: {
        Subscribe2: [
          "IndividualBasicMonthly",
          {
            setup_intent: "seti_2",
            setup_intent_client_secret: null,
            redirect_status: "RequiresPaymentMethod",
          },
          null,
        ],
      },
    },
    url: "/user/subscribe-2/individual-basic-monthly",
    fromUrl: {
      route: {
        User: {
          Subscribe2: [
            "IndividualBasicMonthly",
            null,
            null,
          ],
        },
      },
      url: "/user/subscribe-2/individual-basic-monthly",
    },
    roundTrips: false,
  },
  {
    variant: "Asset.Play.Jig(ltr)",
    route: {
      Asset: {
        Play: {
          Jig: [
            "00000000-0000-4000-8000-000000000001",
            null,
            {
              draft_or_live: "Live",
              play_token: null,
              players_name: null,
              is_student: false,
              quota: false,
              direction: "LeftToRight",
              scoring: null,
              drag_assist: null,
            },
          ],
        },
      },
    },
    url: "/asset/play/jig/00000000-0000-4000-8000-000000000001?draft_or_live=live&is_student=false&quota=false&direction=ltr",
    fromUrl: {
      route: {
        Asset: {
          Play: {
            Jig: [
              "00000000-0000-4000-8000-000000000001",
              null,
              {
                draft_or_live: "Live",
                play_token: null,
                players_name: null,
                is_student: false,
                quota: false,
                direction: "LeftToRight",
                scoring: null,
                drag_assist: null,
              },
            ],
          },
        },
      },
      url: "/asset/play/jig/00000000-0000-4000-8000-000000000001?draft_or_live=live&is_student=false&quota=false&direction=ltr",
    },
    roundTrips: true,
  },
] satisfies RouteTableConstructed[];

export const urls = [
  {
    url: "/",
    fromUrl: {
      route: {
        Home: "Home",
      },
      url: "/",
    },
  },
  {
    url: "/home",
    fromUrl: {
      route: "NotFound",
      url: "/404",
    },
  },
  {
    url: "/home/",
    fromUrl: {
      route: "NotFound",
      url: "/404",
    },
  },
  {
    url: "/home/search",
    fromUrl: {
      route: {
        Home: {
          Search: {
            q: "",
            language: null,
            is_rated: null,
            user_id: null,
            age_ranges: [],
            affiliations: [],
            categories: [],
          },
        },
      },
      url: "/home/search?",
    },
  },
  {
    url: "/home/search?q=shalom",
    fromUrl: {
      route: {
        Home: {
          Search: {
            q: "shalom",
            language: null,
            is_rated: null,
            user_id: null,
            age_ranges: [],
            affiliations: [],
            categories: [],
          },
        },
      },
      url: "/home/search?q=shalom",
    },
  },
  {
    url: "/home/search?q=a+b&language=he&isRated=true",
    fromUrl: {
      route: {
        Home: {
          Search: {
            q: "a b",
            language: "he",
            is_rated: true,
            user_id: null,
            age_ranges: [],
            affiliations: [],
            categories: [],
          },
        },
      },
      url: "/home/search?q=a+b&language=he&isRated=true",
    },
  },
  {
    url: "/home/search?ageRanges=00000000-0000-4000-8000-00000000000a,00000000-0000-4000-8000-00000000000b",
    fromUrl: {
      route: {
        Home: {
          Search: {
            q: "",
            language: null,
            is_rated: null,
            user_id: null,
            age_ranges: [
              "00000000-0000-4000-8000-00000000000a",
              "00000000-0000-4000-8000-00000000000b",
            ],
            affiliations: [],
            categories: [],
          },
        },
      },
      url: "/home/search?ageRanges=00000000-0000-4000-8000-00000000000a%2C00000000-0000-4000-8000-00000000000b",
    },
  },
  {
    url: "/home/search?q=%26amp",
    fromUrl: {
      route: {
        Home: {
          Search: {
            q: "&amp",
            language: null,
            is_rated: null,
            user_id: null,
            age_ranges: [],
            affiliations: [],
            categories: [],
          },
        },
      },
      url: "/home/search?q=%26amp",
    },
  },
  {
    url: "/home/search?unknown=1",
    fromUrl: {
      route: {
        Home: {
          Search: {
            q: "",
            language: null,
            is_rated: null,
            user_id: null,
            age_ranges: [],
            affiliations: [],
            categories: [],
          },
        },
      },
      url: "/home/search?",
    },
  },
  {
    url: "/home/search?isRated=yes",
    fromUrl: {
      crash: "unwrap_ji",
      message: "`unwrap_ji` failed",
      source: "frontend/apps/crates/utils/src/routes.rs (Route::from_url)",
      navigation: null,
    },
  },
  {
    url: "/home/pricing/schools",
    fromUrl: {
      route: "NotFound",
      url: "/404",
    },
  },
  {
    url: "/home/plan/unknown",
    fromUrl: {
      route: "NotFound",
      url: "/404",
    },
  },
  {
    url: "/kids/",
    fromUrl: {
      route: {
        Kids: {
          StudentCode: "",
        },
      },
      url: "/kids/",
    },
  },
  {
    url: "/kids/123456/extra",
    fromUrl: {
      route: "NotFound",
      url: "/404",
    },
  },
  {
    url: "/classroom/codes/not-a-uuid",
    fromUrl: {
      crash: "panic",
      message: "called `Result::unwrap()` on an `Err` value: Error(Char { character: 'n', index: 1 })",
      source: "frontend/apps/crates/utils/src/routes.rs:478",
      navigation: null,
    },
  },
  {
    url: "/classroom/codes/00000000-0000-4000-8000-000000000001/abc/sessions",
    fromUrl: {
      crash: "unwrap_ji",
      message: "`unwrap_ji` failed",
      source: "frontend/apps/crates/utils/src/routes.rs (Route::from_url)",
      navigation: null,
    },
  },
  {
    url: "/classroom/codes/00000000-0000-4000-8000-000000000001/000123/sessions",
    fromUrl: {
      route: {
        Classroom: {
          Codes: {
            JigCodeSession: [
              "00000000-0000-4000-8000-000000000001",
              123,
            ],
          },
        },
      },
      url: "/classroom/codes/00000000-0000-4000-8000-000000000001/000123/sessions",
    },
  },
  {
    url: "/dev/showcase/001",
    fromUrl: {
      route: {
        Dev: {
          Showcase: [
            "001",
            "",
          ],
        },
      },
      url: "/dev/showcase/001?page=",
    },
  },
  {
    url: "/dev/scratch/001?page=a&page=b",
    fromUrl: {
      route: {
        Dev: {
          Scratch: [
            "001",
            "a",
          ],
        },
      },
      url: "/dev/scratch/001?page=a",
    },
  },
  {
    url: "/community/search",
    fromUrl: {
      route: {
        Community: {
          Search: {
            q: "",
          },
        },
      },
      url: "/community/search?",
    },
  },
  {
    url: "/community/search?q=a&x=1",
    fromUrl: {
      route: {
        Community: {
          Search: {
            q: "a",
          },
        },
      },
      url: "/community/search?q=a",
    },
  },
  {
    url: "/community/members/not-a-uuid",
    fromUrl: {
      crash: "unwrap_ji",
      message: "`unwrap_ji` failed",
      source: "frontend/apps/crates/utils/src/routes.rs (Route::from_url)",
      navigation: null,
    },
  },
  {
    url: "/community/members/00000000-0000-4000-8000-000000000006/extra",
    fromUrl: {
      route: "NotFound",
      url: "/404",
    },
  },
  {
    url: "/user/login",
    fromUrl: {
      route: {
        User: {
          Login: {
            redirect: "",
            basic_tried_oauth: false,
          },
        },
      },
      url: "/user/login?",
    },
  },
  {
    url: "/user/login?redirect=%2Fasset%2Fedit%2Fstudio",
    fromUrl: {
      route: {
        User: {
          Login: {
            redirect: "/asset/edit/studio",
            basic_tried_oauth: false,
          },
        },
      },
      url: "/user/login?redirect=%2Fasset%2Fedit%2Fstudio",
    },
  },
  {
    url: "/user/login?basic_tried_oauth=true",
    fromUrl: {
      route: {
        User: {
          Login: {
            redirect: "",
            basic_tried_oauth: true,
          },
        },
      },
      url: "/user/login?basic_tried_oauth=true",
    },
  },
  {
    url: "/user/login?basic_tried_oauth=1",
    fromUrl: {
      crash: "unwrap_ji",
      message: "`unwrap_ji` failed",
      source: "frontend/apps/crates/utils/src/routes.rs (Route::from_url)",
      navigation: null,
    },
  },
  {
    url: "/user/register?login_before_register=true",
    fromUrl: {
      route: {
        User: {
          Register: {
            login_before_register: true,
          },
        },
      },
      url: "/user/register?login_before_register=true",
    },
  },
  {
    url: "/user/register?login_before_register=yes",
    fromUrl: {
      crash: "unwrap_ji",
      message: "`unwrap_ji` failed",
      source: "frontend/apps/crates/utils/src/routes.rs (Route::from_url)",
      navigation: null,
    },
  },
  {
    url: "/user/register-oauth",
    fromUrl: {
      route: {
        User: "NoAuth",
      },
      url: "/user/no-auth",
    },
  },
  {
    url: "/user/register-oauth?code=abc&state=1",
    fromUrl: {
      route: {
        User: {
          RegisterOauth: {
            Google: "abc",
          },
        },
      },
      url: "/user/register-oauth",
    },
  },
  {
    url: "/user/login-oauth?code=abc",
    fromUrl: {
      route: {
        User: {
          LoginOauth: {
            Google: "abc",
          },
        },
      },
      url: "/user/login-oauth",
    },
  },
  {
    url: "/user/continue-registration?email=a%40example.com",
    fromUrl: {
      route: {
        User: {
          ContinueRegistration: {
            email: "a@example.com",
            name: null,
            profile_picture: null,
            given_name: null,
            family_name: null,
            locale: null,
          },
        },
      },
      url: "/user/continue-registration?email=a%40example.com",
    },
  },
  {
    url: "/user/continue-registration?name=x",
    fromUrl: {
      crash: "unwrap_ji",
      message: "`unwrap_ji` failed",
      source: "frontend/apps/crates/utils/src/routes.rs (Route::from_url)",
      navigation: null,
    },
  },
  {
    url: "/user/school-start/school-level-1-annually",
    fromUrl: {
      route: {
        User: {
          SchoolStart: [
            "SchoolLevel1Annually",
            null,
          ],
        },
      },
      url: "/user/school-start/school-level-1-annually",
    },
  },
  {
    url: "/user/school-start/unknown-plan",
    fromUrl: {
      crash: "unwrap_ji",
      message: "`unwrap_ji` failed",
      source: "frontend/apps/crates/utils/src/routes.rs (Route::from_url)",
      navigation: null,
    },
  },
  {
    url: "/user/subscribe-2/individual-pro-annually?setup_intent=seti_1&setup_intent_client_secret=s&redirect_status=succeeded&promo=P",
    fromUrl: {
      route: {
        User: {
          Subscribe2: [
            "IndividualProAnnually",
            {
              setup_intent: "seti_1",
              setup_intent_client_secret: "s",
              redirect_status: "Succeeded",
            },
            "P",
          ],
        },
      },
      url: "/user/subscribe-2/individual-pro-annually?promo=P",
    },
  },
  {
    url: "/user/subscribe-2/individual-pro-annually?redirect_status=bogus",
    fromUrl: {
      crash: "unwrap_ji",
      message: "`unwrap_ji` failed",
      source: "frontend/apps/crates/utils/src/routes.rs (Route::from_url)",
      navigation: null,
    },
  },
  {
    url: "/user/welcome",
    fromUrl: {
      route: {
        User: {
          Welcome: {
            subscribed: false,
          },
        },
      },
      url: "/user/welcome?subscribed=false",
    },
  },
  {
    url: "/user/welcome?subscribed=true",
    fromUrl: {
      route: {
        User: {
          Welcome: {
            subscribed: true,
          },
        },
      },
      url: "/user/welcome?subscribed=true",
    },
  },
  {
    url: "/user/welcome?subscribed=1",
    fromUrl: {
      crash: "unwrap_ji",
      message: "`unwrap_ji` failed",
      source: "frontend/apps/crates/utils/src/routes.rs (Route::from_url)",
      navigation: null,
    },
  },
  {
    url: "/admin/featured-jigs",
    fromUrl: {
      route: "NotFound",
      url: "/404",
    },
  },
  {
    url: "/admin/features-jigs",
    fromUrl: {
      route: {
        Admin: "FeaturedJigs",
      },
      url: "/admin/features-jigs",
    },
  },
  {
    url: "/admin/image-search",
    fromUrl: {
      route: {
        Admin: {
          ImageSearch: null,
        },
      },
      url: "/admin/image-search",
    },
  },
  {
    url: "/admin/image-search?q=lion&page=2",
    fromUrl: {
      route: {
        Admin: {
          ImageSearch: {
            q: "lion",
            size: null,
            page: 2,
            styles: [],
            age_ranges: [],
            affiliations: [],
            categories: [],
            tags: [],
            tags_priority: [],
            is_premium: null,
            is_published: null,
            page_limit: null,
          },
        },
      },
      url: "/admin/image-search?q=lion&page=2",
    },
  },
  {
    url: "/admin/image-meta/00000000-0000-4000-8000-00000000000d/yes",
    fromUrl: {
      crash: "unwrap_ji",
      message: "`unwrap_ji` failed",
      source: "frontend/apps/crates/utils/src/routes.rs (Route::from_url)",
      navigation: null,
    },
  },
  {
    url: "/admin/image-meta/00000000-0000-4000-8000-00000000000d/true",
    fromUrl: {
      route: {
        Admin: {
          ImageMeta: [
            "00000000-0000-4000-8000-00000000000d",
            true,
          ],
        },
      },
      url: "/admin/image-meta/00000000-0000-4000-8000-00000000000d/true",
    },
  },
  {
    url: "/asset/edit/jig/debug",
    fromUrl: {
      route: {
        Asset: {
          Edit: {
            Jig: [
              "00000000-0000-0000-0000-000000000000",
              "Landing",
            ],
          },
        },
      },
      url: "/asset/edit/jig/00000000-0000-0000-0000-000000000000",
    },
  },
  {
    url: "/asset/edit/resource/debug",
    fromUrl: {
      route: {
        Asset: {
          Edit: {
            Resource: [
              "00000000-0000-0000-0000-000000000000",
              "Landing",
            ],
          },
        },
      },
      url: "/asset/edit/resource/00000000-0000-0000-0000-000000000000",
    },
  },
  {
    url: "/asset/edit/playlist/debug",
    fromUrl: {
      route: {
        Asset: {
          Edit: {
            Playlist: [
              "00000000-0000-0000-0000-000000000000",
              "Landing",
            ],
          },
        },
      },
      url: "/asset/edit/playlist/00000000-0000-0000-0000-000000000000",
    },
  },
  {
    url: "/asset/edit/jig/00000000-0000-4000-8000-000000000001/not-a-uuid",
    fromUrl: {
      crash: "unwrap_ji",
      message: "`unwrap_ji` failed",
      source: "frontend/apps/crates/utils/src/routes.rs (Route::from_url)",
      navigation: null,
    },
  },
  {
    url: "/asset/edit/course/00000000-0000-4000-8000-000000000004/unit",
    fromUrl: {
      route: {
        Asset: {
          Edit: {
            Course: [
              "00000000-0000-4000-8000-000000000004",
              {
                Unit: null,
              },
            ],
          },
        },
      },
      url: "/asset/edit/course/00000000-0000-4000-8000-000000000004/unit",
    },
  },
  {
    url: "/asset/edit/course/00000000-0000-4000-8000-000000000004/unit/00000000-0000-4000-8000-000000000005",
    fromUrl: {
      route: {
        Asset: {
          Edit: {
            Course: [
              "00000000-0000-4000-8000-000000000004",
              {
                Unit: "00000000-0000-4000-8000-000000000005",
              },
            ],
          },
        },
      },
      url: "/asset/edit/course/00000000-0000-4000-8000-000000000004/unit/00000000-0000-4000-8000-000000000005",
    },
  },
  {
    url: "/asset/play/jig/debug",
    fromUrl: {
      route: {
        Asset: {
          Play: {
            Jig: [
              "00000000-0000-0000-0000-000000000000",
              "00000000-0000-0000-0000-000000000000",
              {
                draft_or_live: "Live",
                play_token: null,
                players_name: null,
                is_student: false,
                quota: false,
                direction: null,
                scoring: null,
                drag_assist: null,
              },
            ],
          },
        },
      },
      url: "/asset/play/jig/00000000-0000-0000-0000-000000000000/00000000-0000-0000-0000-000000000000?draft_or_live=live&is_student=false&quota=false",
    },
  },
  {
    url: "/asset/play/jig/debug?draft_or_live=draft",
    fromUrl: {
      route: {
        Asset: {
          Play: {
            Jig: [
              "00000000-0000-0000-0000-000000000000",
              "00000000-0000-0000-0000-000000000000",
              {
                draft_or_live: "Draft",
                play_token: null,
                players_name: null,
                is_student: false,
                quota: false,
                direction: null,
                scoring: null,
                drag_assist: null,
              },
            ],
          },
        },
      },
      url: "/asset/play/jig/00000000-0000-0000-0000-000000000000/00000000-0000-0000-0000-000000000000?draft_or_live=draft&is_student=false&quota=false",
    },
  },
  {
    url: "/asset/play/jig/00000000-0000-4000-8000-000000000001",
    fromUrl: {
      route: {
        Asset: {
          Play: {
            Jig: [
              "00000000-0000-4000-8000-000000000001",
              null,
              {
                draft_or_live: "Live",
                play_token: null,
                players_name: null,
                is_student: false,
                quota: false,
                direction: null,
                scoring: null,
                drag_assist: null,
              },
            ],
          },
        },
      },
      url: "/asset/play/jig/00000000-0000-4000-8000-000000000001?draft_or_live=live&is_student=false&quota=false",
    },
  },
  {
    url: "/asset/play/jig/00000000-0000-4000-8000-000000000001?draft=true",
    fromUrl: {
      route: {
        Asset: {
          Play: {
            Jig: [
              "00000000-0000-4000-8000-000000000001",
              null,
              {
                draft_or_live: "Draft",
                play_token: null,
                players_name: null,
                is_student: false,
                quota: false,
                direction: null,
                scoring: null,
                drag_assist: null,
              },
            ],
          },
        },
      },
      url: "/asset/play/jig/00000000-0000-4000-8000-000000000001?draft_or_live=draft&is_student=false&quota=false",
    },
  },
  {
    url: "/asset/play/jig/00000000-0000-4000-8000-000000000001?draft=1",
    fromUrl: {
      route: {
        Asset: {
          Play: {
            Jig: [
              "00000000-0000-4000-8000-000000000001",
              null,
              {
                draft_or_live: "Live",
                play_token: null,
                players_name: null,
                is_student: false,
                quota: false,
                direction: null,
                scoring: null,
                drag_assist: null,
              },
            ],
          },
        },
      },
      url: "/asset/play/jig/00000000-0000-4000-8000-000000000001?draft_or_live=live&is_student=false&quota=false",
    },
  },
  {
    url: "/asset/play/jig/00000000-0000-4000-8000-000000000001?draft_or_live=draft",
    fromUrl: {
      route: {
        Asset: {
          Play: {
            Jig: [
              "00000000-0000-4000-8000-000000000001",
              null,
              {
                draft_or_live: "Draft",
                play_token: null,
                players_name: null,
                is_student: false,
                quota: false,
                direction: null,
                scoring: null,
                drag_assist: null,
              },
            ],
          },
        },
      },
      url: "/asset/play/jig/00000000-0000-4000-8000-000000000001?draft_or_live=draft&is_student=false&quota=false",
    },
  },
  {
    url: "/asset/play/jig/00000000-0000-4000-8000-000000000001?draft_or_live=live&draft=true",
    fromUrl: {
      route: {
        Asset: {
          Play: {
            Jig: [
              "00000000-0000-4000-8000-000000000001",
              null,
              {
                draft_or_live: "Draft",
                play_token: null,
                players_name: null,
                is_student: false,
                quota: false,
                direction: null,
                scoring: null,
                drag_assist: null,
              },
            ],
          },
        },
      },
      url: "/asset/play/jig/00000000-0000-4000-8000-000000000001?draft_or_live=draft&is_student=false&quota=false",
    },
  },
  {
    url: "/asset/play/jig/00000000-0000-4000-8000-000000000001?players_name=Dana%20Levi&is_student=true",
    fromUrl: {
      route: {
        Asset: {
          Play: {
            Jig: [
              "00000000-0000-4000-8000-000000000001",
              null,
              {
                draft_or_live: "Live",
                play_token: null,
                players_name: "Dana Levi",
                is_student: true,
                quota: false,
                direction: null,
                scoring: null,
                drag_assist: null,
              },
            ],
          },
        },
      },
      url: "/asset/play/jig/00000000-0000-4000-8000-000000000001?draft_or_live=live&players_name=Dana+Levi&is_student=true&quota=false",
    },
  },
  {
    url: "/asset/play/jig/00000000-0000-4000-8000-000000000001?direction=rtl",
    fromUrl: {
      route: {
        Asset: {
          Play: {
            Jig: [
              "00000000-0000-4000-8000-000000000001",
              null,
              {
                draft_or_live: "Live",
                play_token: null,
                players_name: null,
                is_student: false,
                quota: false,
                direction: "RightToLeft",
                scoring: null,
                drag_assist: null,
              },
            ],
          },
        },
      },
      url: "/asset/play/jig/00000000-0000-4000-8000-000000000001?draft_or_live=live&is_student=false&quota=false&direction=rtl",
    },
  },
  {
    url: "/asset/play/jig/00000000-0000-4000-8000-000000000001?direction=RightToLeft",
    fromUrl: {
      crash: "unwrap_ji",
      message: "`unwrap_ji` failed",
      source: "frontend/apps/crates/utils/src/routes.rs (Route::from_url)",
      navigation: null,
    },
  },
  {
    url: "/asset/play/jig/00000000-0000-4000-8000-000000000001?scoring=true&drag_assist=false",
    fromUrl: {
      route: {
        Asset: {
          Play: {
            Jig: [
              "00000000-0000-4000-8000-000000000001",
              null,
              {
                draft_or_live: "Live",
                play_token: null,
                players_name: null,
                is_student: false,
                quota: false,
                direction: null,
                scoring: true,
                drag_assist: false,
              },
            ],
          },
        },
      },
      url: "/asset/play/jig/00000000-0000-4000-8000-000000000001?draft_or_live=live&is_student=false&quota=false&scoring=true&drag_assist=false",
    },
  },
  {
    url: "/asset/play/jig/00000000-0000-4000-8000-000000000001?quota=true&play_token=tok",
    fromUrl: {
      route: {
        Asset: {
          Play: {
            Jig: [
              "00000000-0000-4000-8000-000000000001",
              null,
              {
                draft_or_live: "Live",
                play_token: "tok",
                players_name: null,
                is_student: false,
                quota: true,
                direction: null,
                scoring: null,
                drag_assist: null,
              },
            ],
          },
        },
      },
      url: "/asset/play/jig/00000000-0000-4000-8000-000000000001?draft_or_live=live&play_token=tok&is_student=false&quota=true",
    },
  },
  {
    url: "/asset/play/jig/00000000-0000-4000-8000-000000000001?is_student=1",
    fromUrl: {
      crash: "unwrap_ji",
      message: "`unwrap_ji` failed",
      source: "frontend/apps/crates/utils/src/routes.rs (Route::from_url)",
      navigation: null,
    },
  },
  {
    url: "/asset/play/jig/00000000-0000-4000-8000-000000000001?unknown=1",
    fromUrl: {
      route: {
        Asset: {
          Play: {
            Jig: [
              "00000000-0000-4000-8000-000000000001",
              null,
              {
                draft_or_live: "Live",
                play_token: null,
                players_name: null,
                is_student: false,
                quota: false,
                direction: null,
                scoring: null,
                drag_assist: null,
              },
            ],
          },
        },
      },
      url: "/asset/play/jig/00000000-0000-4000-8000-000000000001?draft_or_live=live&is_student=false&quota=false",
    },
  },
  {
    url: "/asset/play/jig/00000000-0000-4000-8000-000000000001/00000000-0000-4000-8000-00000000000d?draft_or_live=draft",
    fromUrl: {
      route: {
        Asset: {
          Play: {
            Jig: [
              "00000000-0000-4000-8000-000000000001",
              "00000000-0000-4000-8000-00000000000d",
              {
                draft_or_live: "Draft",
                play_token: null,
                players_name: null,
                is_student: false,
                quota: false,
                direction: null,
                scoring: null,
                drag_assist: null,
              },
            ],
          },
        },
      },
      url: "/asset/play/jig/00000000-0000-4000-8000-000000000001/00000000-0000-4000-8000-00000000000d?draft_or_live=draft&is_student=false&quota=false",
    },
  },
  {
    url: "/asset/play/playlist/00000000-0000-4000-8000-000000000002?is_student=true",
    fromUrl: {
      route: {
        Asset: {
          Play: {
            Playlist: [
              "00000000-0000-4000-8000-000000000002",
              {
                draft_or_live: "Live",
                is_student: true,
              },
            ],
          },
        },
      },
      url: "/asset/play/playlist/00000000-0000-4000-8000-000000000002?draft_or_live=live&is_student=true",
    },
  },
  {
    url: "/asset/play/course/00000000-0000-4000-8000-000000000004/00000000-0000-4000-8000-000000000005?draft_or_live=draft&is_student=false",
    fromUrl: {
      route: "NotFound",
      url: "/404",
    },
  },
  {
    url: "/asset/play/course/00000000-0000-4000-8000-000000000004/unit/00000000-0000-4000-8000-000000000005",
    fromUrl: {
      route: {
        Asset: {
          Play: {
            Course: [
              "00000000-0000-4000-8000-000000000004",
              "00000000-0000-4000-8000-000000000005",
              {
                draft_or_live: "Live",
                is_student: false,
              },
            ],
          },
        },
      },
      url: "/asset/play/course/00000000-0000-4000-8000-000000000004/unit/00000000-0000-4000-8000-000000000005?draft_or_live=live&is_student=false",
    },
  },
  {
    url: "/module/memory/edit/jig/debug",
    fromUrl: {
      route: {
        Module: {
          Edit: [
            "Memory",
            {
              JigId: "00000000-0000-0000-0000-000000000000",
            },
            "00000000-0000-0000-0000-000000000000",
          ],
        },
      },
      url: "/module/memory/edit/jig/00000000-0000-0000-0000-000000000000/00000000-0000-0000-0000-000000000000",
    },
  },
  {
    url: "/module/memory/edit/jig/debug/debug",
    fromUrl: {
      route: {
        Module: {
          Edit: [
            "Memory",
            {
              JigId: "00000000-0000-0000-0000-000000000000",
            },
            "00000000-0000-0000-0000-000000000000",
          ],
        },
      },
      url: "/module/memory/edit/jig/00000000-0000-0000-0000-000000000000/00000000-0000-0000-0000-000000000000",
    },
  },
  {
    url: "/module/memory/play/jig/debug",
    fromUrl: {
      route: {
        Module: {
          Play: [
            "Memory",
            {
              JigId: "00000000-0000-0000-0000-000000000000",
            },
            "00000000-0000-0000-0000-000000000000",
          ],
        },
      },
      url: "/module/memory/play/jig/00000000-0000-0000-0000-000000000000/00000000-0000-0000-0000-000000000000",
    },
  },
  {
    url: "/module/memory/play/playlist/00000000-0000-4000-8000-000000000002/00000000-0000-4000-8000-00000000000d",
    fromUrl: {
      route: {
        Module: {
          Play: [
            "Memory",
            {
              PlaylistId: "00000000-0000-4000-8000-000000000002",
            },
            "00000000-0000-4000-8000-00000000000d",
          ],
        },
      },
      url: "/module/memory/play/playlist/00000000-0000-4000-8000-000000000002/00000000-0000-4000-8000-00000000000d",
    },
  },
  {
    url: "/module/tapping-board/play/jig/00000000-0000-4000-8000-000000000001/00000000-0000-4000-8000-00000000000d?iframe_data=true",
    fromUrl: {
      route: {
        Module: {
          Play: [
            "TappingBoard",
            {
              JigId: "00000000-0000-4000-8000-000000000001",
            },
            "00000000-0000-4000-8000-00000000000d",
          ],
        },
      },
      url: "/module/tapping-board/play/jig/00000000-0000-4000-8000-000000000001/00000000-0000-4000-8000-00000000000d",
    },
  },
  {
    url: "/module/no-such-kind/play/jig/00000000-0000-4000-8000-000000000001/00000000-0000-4000-8000-00000000000d",
    fromUrl: {
      crash: "expect_ji",
      message: "unknown module kind!",
      source: "frontend/apps/crates/utils/src/routes.rs (Route::from_url)",
      navigation: null,
    },
  },
  {
    url: "/module/memory/play/no-such-asset/00000000-0000-4000-8000-000000000001/00000000-0000-4000-8000-00000000000d",
    fromUrl: {
      crash: "unwrap_ji",
      message: "`unwrap_ji` failed",
      source: "frontend/apps/crates/utils/src/routes.rs (Route::from_url)",
      navigation: null,
    },
  },
  {
    url: "/module/memory/play/jig/not-a-uuid/00000000-0000-4000-8000-00000000000d",
    fromUrl: {
      crash: "unwrap_ji",
      message: "`unwrap_ji` failed",
      source: "frontend/apps/crates/utils/src/routes.rs (Route::from_url)",
      navigation: null,
    },
  },
  {
    url: "/module/memory/play/jig/00000000-0000-4000-8000-000000000001/00000000-0000-4000-8000-00000000000d?screenshot=true&draft_or_live=draft",
    fromUrl: {
      route: {
        Module: {
          Play: [
            "Memory",
            {
              JigId: "00000000-0000-4000-8000-000000000001",
            },
            "00000000-0000-4000-8000-00000000000d",
          ],
        },
      },
      url: "/module/memory/play/jig/00000000-0000-4000-8000-000000000001/00000000-0000-4000-8000-00000000000d",
    },
  },
  {
    url: "/404",
    fromUrl: {
      route: "NotFound",
      url: "/404",
    },
  },
  {
    url: "/no/such/page",
    fromUrl: {
      route: "NotFound",
      url: "/404",
    },
  },
  {
    url: "/asset/edit/studio/",
    fromUrl: {
      route: "NotFound",
      url: "/404",
    },
  },
  {
    url: "/jig/play/00000000-0000-4000-8000-000000000001",
    fromUrl: {
      crash: "panic",
      message: "internal error: entered unreachable code",
      source: "frontend/apps/crates/utils/src/routes.rs:844",
      navigation: "/asset/play/jig/00000000-0000-4000-8000-000000000001",
    },
  },
  {
    url: "/jig/edit/00000000-0000-4000-8000-000000000001/00000000-0000-4000-8000-00000000000d",
    fromUrl: {
      crash: "panic",
      message: "internal error: entered unreachable code",
      source: "frontend/apps/crates/utils/src/routes.rs:844",
      navigation: "/asset/edit/jig/00000000-0000-4000-8000-000000000001/00000000-0000-4000-8000-00000000000d",
    },
  },
  {
    url: "/jig/play",
    fromUrl: {
      crash: "panic",
      message: "internal error: entered unreachable code",
      source: "frontend/apps/crates/utils/src/routes.rs:844",
      navigation: "/asset/play/jig/",
    },
  },
  {
    url: "/jig/play/00000000-0000-4000-8000-000000000001/00000000-0000-4000-8000-00000000000d/extra",
    fromUrl: {
      route: "NotFound",
      url: "/404",
    },
  },
  {
    url: "/module/memory/play/jig/debug/debug",
    fromUrl: {
      route: {
        Module: {
          Play: [
            "Memory",
            {
              JigId: "00000000-0000-0000-0000-000000000000",
            },
            "00000000-0000-0000-0000-000000000000",
          ],
        },
      },
      url: "/module/memory/play/jig/00000000-0000-0000-0000-000000000000/00000000-0000-0000-0000-000000000000",
    },
  },
  {
    url: "/module/memory/edit/playlist/debug",
    fromUrl: {
      route: {
        Module: {
          Edit: [
            "Memory",
            {
              PlaylistId: "00000000-0000-0000-0000-000000000000",
            },
            "00000000-0000-0000-0000-000000000000",
          ],
        },
      },
      url: "/module/memory/edit/playlist/00000000-0000-0000-0000-000000000000/00000000-0000-0000-0000-000000000000",
    },
  },
  {
    url: "/user/send-email-confirmation/dana%40example.com",
    fromUrl: {
      route: {
        User: {
          SendEmailConfirmation: "dana%40example.com",
        },
      },
      url: "/user/send-email-confirmation/dana%40example.com",
    },
  },
  {
    url: "/user/verify-email/a%2Fb",
    fromUrl: {
      route: {
        User: {
          VerifyEmail: "a%2Fb",
        },
      },
      url: "/user/verify-email/a%2Fb",
    },
  },
  {
    url: "/kids/%D7%90%D7%91",
    fromUrl: {
      route: {
        Kids: {
          StudentCode: "%D7%90%D7%91",
        },
      },
      url: "/kids/%D7%90%D7%91",
    },
  },
  {
    url: "/home/pricing/school?x=1",
    fromUrl: {
      route: {
        Home: {
          Pricing: "Schools",
        },
      },
      url: "/home/pricing/school",
    },
  },
  {
    url: "/user/subscribe-1/school-level1-annually",
    fromUrl: {
      crash: "unwrap_ji",
      message: "`unwrap_ji` failed",
      source: "frontend/apps/crates/utils/src/routes.rs (Route::from_url)",
      navigation: null,
    },
  },
  {
    url: "/user/subscribe-1/school-level-1-annually?promo=A%20B",
    fromUrl: {
      route: {
        User: {
          Subscribe1: [
            "SchoolLevel1Annually",
            "A B",
          ],
        },
      },
      url: "/user/subscribe-1/school-level-1-annually?promo=A%20B",
    },
  },
  {
    url: "/asset/play/jig/00000000-0000-4000-8000-000000000001?direction=ltr",
    fromUrl: {
      route: {
        Asset: {
          Play: {
            Jig: [
              "00000000-0000-4000-8000-000000000001",
              null,
              {
                draft_or_live: "Live",
                play_token: null,
                players_name: null,
                is_student: false,
                quota: false,
                direction: "LeftToRight",
                scoring: null,
                drag_assist: null,
              },
            ],
          },
        },
      },
      url: "/asset/play/jig/00000000-0000-4000-8000-000000000001?draft_or_live=live&is_student=false&quota=false&direction=ltr",
    },
  },
  {
    url: "/asset/play/jig/00000000-0000-4000-8000-000000000001?draft_or_live=draft&draft=false",
    fromUrl: {
      route: {
        Asset: {
          Play: {
            Jig: [
              "00000000-0000-4000-8000-000000000001",
              null,
              {
                draft_or_live: "Draft",
                play_token: null,
                players_name: null,
                is_student: false,
                quota: false,
                direction: null,
                scoring: null,
                drag_assist: null,
              },
            ],
          },
        },
      },
      url: "/asset/play/jig/00000000-0000-4000-8000-000000000001?draft_or_live=draft&is_student=false&quota=false",
    },
  },
  {
    url: "/asset/play/jig/00000000-0000-4000-8000-000000000001?scoring=1",
    fromUrl: {
      crash: "unwrap_ji",
      message: "`unwrap_ji` failed",
      source: "frontend/apps/crates/utils/src/routes.rs (Route::from_url)",
      navigation: null,
    },
  },
  {
    url: "/admin/image-search?q=lion&page=x",
    fromUrl: {
      crash: "unwrap_ji",
      message: "`unwrap_ji` failed",
      source: "frontend/apps/crates/utils/src/routes.rs (Route::from_url)",
      navigation: null,
    },
  },
  {
    url: "/community/circles/not-a-uuid",
    fromUrl: {
      crash: "unwrap_ji",
      message: "`unwrap_ji` failed",
      source: "frontend/apps/crates/utils/src/routes.rs (Route::from_url)",
      navigation: null,
    },
  },
  {
    url: "/asset/edit/course/00000000-0000-4000-8000-000000000004/cover/not-a-uuid",
    fromUrl: {
      crash: "unwrap_ji",
      message: "`unwrap_ji` failed",
      source: "frontend/apps/crates/utils/src/routes.rs (Route::from_url)",
      navigation: null,
    },
  },
  {
    url: "/admin/search-settings/",
    fromUrl: {
      route: "NotFound",
      url: "/404",
    },
  },
  {
    url: "/admin/search-settings/x",
    fromUrl: {
      route: "NotFound",
      url: "/404",
    },
  },
  {
    url: "/admin/search-settings?tab=1",
    fromUrl: {
      route: {
        Admin: "SearchSettings",
      },
      url: "/admin/search-settings",
    },
  },
  {
    url: "/admin/image-generation/",
    fromUrl: {
      route: "NotFound",
      url: "/404",
    },
  },
  {
    url: "/admin/image-generation/x",
    fromUrl: {
      route: "NotFound",
      url: "/404",
    },
  },
  {
    url: "/admin/image-generation?tab=1",
    fromUrl: {
      route: {
        Admin: "ImageGeneration",
      },
      url: "/admin/image-generation",
    },
  },
  {
    url: "/asset/edit/ai-creator/",
    fromUrl: {
      route: "NotFound",
      url: "/404",
    },
  },
  {
    url: "/asset/edit/ai-creator/x",
    fromUrl: {
      route: "NotFound",
      url: "/404",
    },
  },
  {
    url: "/asset/edit/ai-creator/debug/x",
    fromUrl: {
      route: "NotFound",
      url: "/404",
    },
  },
  {
    url: "/asset/edit/ai-creator/job",
    fromUrl: {
      route: "NotFound",
      url: "/404",
    },
  },
  {
    url: "/asset/edit/ai-creator/job/",
    fromUrl: {
      route: "NotFound",
      url: "/404",
    },
  },
  {
    url: "/asset/edit/ai-creator/job/not-a-uuid",
    fromUrl: {
      route: "NotFound",
      url: "/404",
    },
  },
  {
    url: "/asset/edit/ai-creator/job/00000000-0000-4000-8000-00000000000F",
    fromUrl: {
      route: {
        Asset: {
          AiCreator: {
            Job: "00000000-0000-4000-8000-00000000000f",
          },
        },
      },
      url: "/asset/edit/ai-creator/job/00000000-0000-4000-8000-00000000000f",
    },
  },
  {
    url: "/asset/edit/ai-creator/job/0000000000004000800000000000000f",
    fromUrl: {
      route: {
        Asset: {
          AiCreator: {
            Job: "00000000-0000-4000-8000-00000000000f",
          },
        },
      },
      url: "/asset/edit/ai-creator/job/00000000-0000-4000-8000-00000000000f",
    },
  },
  {
    url: "/asset/edit/ai-creator/job/00000000-0000-4000-8000-000000000001/x",
    fromUrl: {
      route: "NotFound",
      url: "/404",
    },
  },
  {
    url: "/asset/edit/ai-creator/00000000-0000-4000-8000-000000000001",
    fromUrl: {
      route: "NotFound",
      url: "/404",
    },
  },
  {
    url: "/asset/edit/jig/00000000-0000-4000-8000-000000000001/question-bank?new=1",
    fromUrl: {
      route: {
        Asset: {
          Edit: {
            Jig: [
              "00000000-0000-4000-8000-000000000001",
              "QuestionBank",
            ],
          },
        },
      },
      url: "/asset/edit/jig/00000000-0000-4000-8000-000000000001/question-bank",
    },
  },
  {
    url: "/asset/edit/jig/00000000-0000-4000-8000-000000000001/question-bank/",
    fromUrl: {
      route: "NotFound",
      url: "/404",
    },
  },
  {
    url: "/asset/edit/jig/00000000-0000-4000-8000-000000000001/question-bank/x",
    fromUrl: {
      route: "NotFound",
      url: "/404",
    },
  },
  {
    url: "/asset/edit/jig/not-a-uuid/question-bank",
    fromUrl: {
      crash: "unwrap_ji",
      message: "`unwrap_ji` failed",
      source: "frontend/apps/crates/utils/src/routes.rs (Route::from_url)",
      navigation: null,
    },
  },
  {
    url: "/asset/edit/jig/debug/question-bank",
    fromUrl: {
      crash: "unwrap_ji",
      message: "`unwrap_ji` failed",
      source: "frontend/apps/crates/utils/src/routes.rs (Route::from_url)",
      navigation: null,
    },
  },
  {
    url: "/asset/edit/jig/00000000-0000-4000-8000-000000000001/assess-review/",
    fromUrl: {
      route: "NotFound",
      url: "/404",
    },
  },
  {
    url: "/asset/edit/jig/00000000-0000-4000-8000-000000000001/assess-review/x",
    fromUrl: {
      route: "NotFound",
      url: "/404",
    },
  },
  {
    url: "/asset/edit/jig/not-a-uuid/assess-review",
    fromUrl: {
      crash: "unwrap_ji",
      message: "`unwrap_ji` failed",
      source: "frontend/apps/crates/utils/src/routes.rs (Route::from_url)",
      navigation: null,
    },
  },
  {
    url: "/asset/edit/jig/debug/assess-review",
    fromUrl: {
      crash: "unwrap_ji",
      message: "`unwrap_ji` failed",
      source: "frontend/apps/crates/utils/src/routes.rs (Route::from_url)",
      navigation: null,
    },
  },
  {
    url: "/module/word-puzzles/edit/jig/00000000-0000-4000-8000-000000000001/not-a-uuid",
    fromUrl: {
      crash: "unwrap_ji",
      message: "`unwrap_ji` failed",
      source: "frontend/apps/crates/utils/src/routes.rs (Route::from_url)",
      navigation: null,
    },
  },
  {
    url: "/module/word-puzzles/play/jig/not-a-uuid/00000000-0000-4000-8000-00000000000d",
    fromUrl: {
      crash: "unwrap_ji",
      message: "`unwrap_ji` failed",
      source: "frontend/apps/crates/utils/src/routes.rs (Route::from_url)",
      navigation: null,
    },
  },
  {
    url: "/module/word-puzzles/play/jig/00000000-0000-4000-8000-000000000001/00000000-0000-4000-8000-00000000000d?ar_deal=00000000-0000-4000-8000-000000000001%2C00000000-0000-4000-8000-000000000002&ar_seed=7",
    fromUrl: {
      route: {
        Module: {
          Play: [
            "WordPuzzles",
            {
              JigId: "00000000-0000-4000-8000-000000000001",
            },
            "00000000-0000-4000-8000-00000000000d",
          ],
        },
      },
      url: "/module/word-puzzles/play/jig/00000000-0000-4000-8000-000000000001/00000000-0000-4000-8000-00000000000d",
    },
  },
  {
    url: "/module/word-puzzles/edit/jig/debug",
    fromUrl: {
      route: {
        Module: {
          Edit: [
            "WordPuzzles",
            {
              JigId: "00000000-0000-0000-0000-000000000000",
            },
            "00000000-0000-0000-0000-000000000000",
          ],
        },
      },
      url: "/module/word-puzzles/edit/jig/00000000-0000-0000-0000-000000000000/00000000-0000-0000-0000-000000000000",
    },
  },
  {
    url: "/module/word-puzzles/play/jig/debug",
    fromUrl: {
      route: {
        Module: {
          Play: [
            "WordPuzzles",
            {
              JigId: "00000000-0000-0000-0000-000000000000",
            },
            "00000000-0000-0000-0000-000000000000",
          ],
        },
      },
      url: "/module/word-puzzles/play/jig/00000000-0000-0000-0000-000000000000/00000000-0000-0000-0000-000000000000",
    },
  },
  {
    url: "/module/wordpuzzles/play/jig/00000000-0000-4000-8000-000000000001/00000000-0000-4000-8000-00000000000d",
    fromUrl: {
      crash: "expect_ji",
      message: "unknown module kind!",
      source: "frontend/apps/crates/utils/src/routes.rs (Route::from_url)",
      navigation: null,
    },
  },
  {
    url: "/module/word_puzzles/edit/jig/00000000-0000-4000-8000-000000000001/00000000-0000-4000-8000-00000000000d",
    fromUrl: {
      crash: "expect_ji",
      message: "unknown module kind!",
      source: "frontend/apps/crates/utils/src/routes.rs (Route::from_url)",
      navigation: null,
    },
  },
  {
    url: "/module/tracing/edit/jig/debug",
    fromUrl: {
      route: {
        Module: {
          Edit: [
            "Tracing",
            {
              JigId: "00000000-0000-0000-0000-000000000000",
            },
            "00000000-0000-0000-0000-000000000000",
          ],
        },
      },
      url: "/module/tracing/edit/jig/00000000-0000-0000-0000-000000000000/00000000-0000-0000-0000-000000000000",
    },
  },
  {
    url: "/module/tracing/play/jig/debug",
    fromUrl: {
      route: {
        Module: {
          Play: [
            "Tracing",
            {
              JigId: "00000000-0000-0000-0000-000000000000",
            },
            "00000000-0000-0000-0000-000000000000",
          ],
        },
      },
      url: "/module/tracing/play/jig/00000000-0000-0000-0000-000000000000/00000000-0000-0000-0000-000000000000",
    },
  },
  {
    url: "/module/tracing/play/jig/00000000-0000-4000-8000-000000000001/not-a-uuid",
    fromUrl: {
      crash: "unwrap_ji",
      message: "`unwrap_ji` failed",
      source: "frontend/apps/crates/utils/src/routes.rs (Route::from_url)",
      navigation: null,
    },
  },
] satisfies RouteTableUrl[];

export const queryForms = [
  {
    struct: "JigPlayerOptions(default)",
    query: "draft_or_live=live&is_student=false&quota=false",
  },
  {
    struct: "PlaylistPlayerOptions(default)",
    query: "draft_or_live=live&is_student=false",
  },
  {
    struct: "CoursePlayerOptions(default)",
    query: "draft_or_live=live&is_student=false",
  },
  {
    struct: "SearchQueryParams(default)",
    query: "",
  },
  {
    struct: "LoginQuery(default)",
    query: "",
  },
  {
    struct: "RegisterQuery(default)",
    query: "login_before_register=false",
  },
  {
    struct: "WelcomeParams(default)",
    query: "subscribed=false",
  },
  {
    struct: "CommunitySearchQuery(default)",
    query: "",
  },
] satisfies RouteQueryForm[];
