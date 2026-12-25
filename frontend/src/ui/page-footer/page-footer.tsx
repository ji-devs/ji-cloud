// The page footer: link columns, contact details, social icons and the dedication line.
//
// Owns: elements/src/core/page-footer/page-footer.ts and its Rust wrapper components/src/page_footer/dom.rs.
// Consumers: the home, pricing, help, gallery and classroom pages.
import type { JSX } from "@solidjs/web";
import { For } from "solid-js";
import { ButtonRect } from "../button-rect/button-rect";
import { hostAttrs, type HostProps } from "../host";
import { ImgUi } from "../img-ui/img-ui";
import styles from "./page-footer.module.css";

const STR_TITLE_JI = "Jewish Interactive";
const STR_TITLE_ABOUT = "About Us";

const STR_JIGS_TITLE = "JIGs";
const STR_JIGS_HEBREW = "Hebrew";
const STR_JIGS_JEWISH_HOLIDAYS = "Jewish holidays";
const STR_JIGS_TORAH = "Torah";
const STR_JIGS_J_STEM = "J-STEM";
const STR_JIGS_ISRAEL = "Israel";
const STR_JIGS_SONGS = "Songs";

const STR_PRODUCT_TITLE = "Product";
const STR_PRODUCT_MANAGE_CLASSROOM = "Manage classroom";
const STR_PRODUCT_CREATE_ACTIVITIES = "Create activities";
const STR_PRODUCT_JOIN_COMMUNITY = "Jigzi community";

const STR_HELP_TITLE = "Help";
const STR_HELP_SUPPORT = "Support & FAQ";
const STR_HELP_TOUR = "Quick tour";
const STR_HELP_TUTORIALS = "Jigzi Tutorials";
const STR_HELP_WEBINARS = "Online webinars";

const STR_CONTACT_TITLE = "Contact us";
const STR_CONTACT_EMAIL = "info@jewishinteractive.org";
const STR_CONTACT_TEL = "Tel: ";
const STR_CONTACT_US = "Ji United States";
const STR_CONTACT_UK = "Ji United Kingdom";
const STR_CONTACT_SOUTH_AFRICA = "Ji South Africa";
const STR_CONTACT_ISRAEL = "Ji Israel";

const STR_ABOUT_TITLE = "Who we are";
const STR_ABOUT_TEXT = `Jewish Interactive is a registered 501(c)(3) in the US with tax ID 46-1331618

The Jewish Interactive Educational Trust is a Section 18A (1)(a) in South Africa (Registration IT36/2012) (PBO 930 038 343)

Jewish Interactive is a registered charity in the UK (Charity Number 1151408)`;
const STR_DONATE = "Donate";

const STR_SERVICES_TITLE = "Products & Services";
const STR_SERVICES_TEACHERS = "Teachers";
const STR_SERVICES_PARENTS = "Parents";
const STR_SERVICES_PRIME = "Ji Prime";
const STR_SERVICES_STUDIO = "Ji Studio";
const STR_SERVICES_COLLECTION = "The Ji Collection";
const STR_SERVICES_J_STEM = "J-STEM";

const STR_PRIVACY = "Privacy Policy";
const STR_TERMS = "Terms & Conditions";
const STR_CHILD_PROTECTION = "Child Protection Policy";

const STR_DEDICATION_TEXT = "Dedicated in memory of Yochanan Hillel ben Mordechai (John Hillel Moshal)";

interface FooterLink {
  readonly text: string;
  readonly href: string;
  readonly target: "_top" | "_blank";
}

// Legacy behavior: the search text is not URL-encoded; the browser encodes the space of "Jewish holidays"
// (elements/src/core/page-footer/page-footer.ts:61-63, PB-Q-_shared-chrome-29).
function searchLink(text: string): FooterLink {
  return { text, href: `/home/search?q=${text}`, target: "_top" };
}

const JIGS_LINKS: readonly FooterLink[] = [
  STR_JIGS_HEBREW,
  STR_JIGS_JEWISH_HOLIDAYS,
  STR_JIGS_TORAH,
  STR_JIGS_J_STEM,
  STR_JIGS_ISRAEL,
  STR_JIGS_SONGS,
].map(searchLink);

const PRODUCT_LINKS: readonly FooterLink[] = [
  { text: STR_PRODUCT_MANAGE_CLASSROOM, href: "/classroom/codes", target: "_top" },
  { text: STR_PRODUCT_CREATE_ACTIVITIES, href: "/asset/edit/studio", target: "_top" },
  { text: STR_PRODUCT_JOIN_COMMUNITY, href: "/community", target: "_top" },
];

const HELP_LINKS: readonly FooterLink[] = [
  { text: STR_HELP_SUPPORT, href: "/home/help", target: "_top" },
  { text: STR_HELP_TOUR, href: "https://youtu.be/QTqqS_fnfX8", target: "_blank" },
  { text: STR_HELP_TUTORIALS, href: "https://www.jewishinteractive.org/how-to-jigzi/", target: "_blank" },
  { text: STR_HELP_WEBINARS, href: "https://www.jewishinteractive.org/jigzi-demo-sessions/", target: "_blank" },
];

const SERVICES_LINKS: readonly FooterLink[] = [
  { text: STR_SERVICES_TEACHERS, href: "https://www.jewishinteractive.org/ji-teachers/", target: "_blank" },
  { text: STR_SERVICES_PARENTS, href: "https://www.jewishinteractive.org/ji-parents/", target: "_blank" },
  { text: STR_SERVICES_PRIME, href: "https://www.jewishinteractive.org/ji-prime-initiatives/", target: "_blank" },
  { text: STR_SERVICES_STUDIO, href: "https://www.jewishinteractive.org/ji-studio-5/", target: "_blank" },
  { text: STR_SERVICES_COLLECTION, href: "https://www.jewishinteractive.org/ji-products-services/the-ji-collection/", target: "_blank" },
  { text: STR_SERVICES_J_STEM, href: "https://www.jewishinteractive.org/ji-products-services/jstem/", target: "_blank" },
];

const CONTACTS: readonly { readonly place: string; readonly number: string; readonly href: string }[] = [
  { place: STR_CONTACT_US, number: "+1 (866) 601-8000", href: "tel:+1 866-601-8000" },
  { place: STR_CONTACT_UK, number: "+44 (0)79 6641 4417", href: "tel:+44 (0)79 6641 4417" },
  { place: STR_CONTACT_SOUTH_AFRICA, number: "+27 (79) 886 5326", href: "tel:+27 (79) 886 5326" },
  // Legacy behavior: this href has a space after "tel:" (page-footer.ts:319, PB-Q-_shared-chrome-29).
  { place: STR_CONTACT_ISRAEL, number: "+972 (0) 54-597 9555", href: "tel: +972 (0) 54-597 9555" },
];

const SOCIALS: readonly { readonly icon: string; readonly href: string }[] = [
  { icon: "facebook", href: "https://www.facebook.com/JewishInteractive" },
  { icon: "instagram", href: "https://www.instagram.com/jewishinteractive" },
  { icon: "youtube", href: "https://www.youtube.com/user/JewishInteractive" },
  // External contract: the media library's file name is spelled "linkdin" (page-footer.ts:335).
  { icon: "linkdin", href: "https://www.linkedin.com/company/jewish-interactive" },
];

function LinkColumn(props: { title: string; links: readonly FooterLink[] }): JSX.Element {
  return (
    <div class={styles["column"]}>
      <h4 class={styles["subtitle"]}>{props.title}</h4>
      <ul class={styles["list"]}>
        <For each={props.links}>
          {(link) => (
            <li>
              <a class={styles["link"]} href={link.href} target={link.target}>
                {link.text}
              </a>
            </li>
          )}
        </For>
      </ul>
    </div>
  );
}

export interface PageFooterProps {
  /** A caller that puts the footer in a slot names it here: `host={{ "data-slot": "footer" }}`. */
  readonly host?: HostProps;
}

export function PageFooter(props: PageFooterProps): JSX.Element {
  const root = hostAttrs("PageFooter", styles["host"], () => props.host);
  return (
    <span {...root}>
      <div class={styles["widthHolder"]}>
        <section class={styles["jiSection"]}>
          <h2 class={styles["title"]}>{STR_TITLE_JI}</h2>
          <div class={styles["columns"]}>
            <LinkColumn title={STR_JIGS_TITLE} links={JIGS_LINKS} />
            <LinkColumn title={STR_PRODUCT_TITLE} links={PRODUCT_LINKS} />
            <LinkColumn title={STR_HELP_TITLE} links={HELP_LINKS} />
            <div class={styles["column"]}>
              <h4 class={styles["subtitle"]}>{STR_CONTACT_TITLE}</h4>
              <dl class={styles["contacts"]}>
                <dd class={styles["contactLine"]}>
                  <a class={styles["link"]} href={`mailto:${STR_CONTACT_EMAIL}`} target="_top">
                    {STR_CONTACT_EMAIL}
                  </a>
                </dd>
                <For each={CONTACTS}>
                  {(contact) => (
                    <>
                      <dt class={styles["contactPlace"]}>{contact.place}</dt>
                      <dd class={styles["contactLine"]}>
                        {STR_CONTACT_TEL}
                        <a class={styles["link"]} href={contact.href} target="_top">
                          {contact.number}
                        </a>
                      </dd>
                    </>
                  )}
                </For>
              </dl>
              <div class={styles["social"]}>
                <For each={SOCIALS}>
                  {(social) => (
                    <a class={styles["link"]} href={social.href} target="_blank">
                      <ImgUi path={`entry/home/footer/social-icon-${social.icon}.svg`} host={{ class: styles["socialIcon"] }} />
                    </a>
                  )}
                </For>
              </div>
            </div>
          </div>
        </section>
        <div class={styles["divider"]} />
        <section class={styles["aboutSection"]}>
          <h2 class={styles["title"]}>{STR_TITLE_ABOUT}</h2>
          <div class={styles["columns"]}>
            <div class={styles["column"]}>
              <h4 class={styles["subtitle"]}>{STR_ABOUT_TITLE}</h4>
              <For each={STR_ABOUT_TEXT.split("\n")}>{(text) => <p>{text}</p>}</For>
              <a href="https://www.jewishinteractive.org/donate/" class={[styles["link"], styles["donateLink"]]} target="_top">
                <ButtonRect color="blue">{STR_DONATE}</ButtonRect>
              </a>
            </div>
            <LinkColumn title={STR_SERVICES_TITLE} links={SERVICES_LINKS} />
          </div>
        </section>
        <section class={styles["bottomSection"]}>
          <a class={styles["link"]} href="https://www.jewishinteractive.org/privacy-policy/" target="_blank">
            {STR_PRIVACY}
          </a>
          <span>|</span>
          <a class={styles["link"]} href="https://www.jewishinteractive.org/terms-and-conditions/" target="_blank">
            {STR_TERMS}
          </a>
          <span>|</span>
          <a
            class={styles["link"]}
            href="https://www.jewishinteractive.org/jewish-interactive-child-protection-policy/"
            target="_blank"
          >
            {STR_CHILD_PROTECTION}
          </a>
        </section>
      </div>
      <div class={styles["horizontalSlider"]} />
      <div class={styles["dedicationTextContainer"]}>
        <span class={styles["dedicationText"]}>{STR_DEDICATION_TEXT}</span>
      </div>
    </span>
  );
}
