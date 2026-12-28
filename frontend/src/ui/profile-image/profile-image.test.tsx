import { afterEach, expect, it } from "vitest";
import { hasComponent, component, mount, unmountAll } from "../overlay/testing";
import { colorOfName, ProfileImage } from "./profile-image";

afterEach(unmountAll);

it("shows initials on the name's colour without an image", () => {
  mount(() => <ProfileImage givenName="ada" familyName="byron" />);
  expect(component("ProfileImage").textContent).toBe("AB");
  expect(colorOfName("a")).toBe("#b38dd0");
  expect(colorOfName("")).toBe("#85a6ef");
});

it.each([
  ["Dana", "Levi", "DL", "#85a6ef"],
  ["amy", "", "A", "#ea9498"],
  ["a", "", "A", "#b38dd0"],
  ["", "", "", "#85a6ef"],
  ["", "b", "B", "#f4924e"],
])("the initials and the colour of %j %j", (givenName, familyName, initials, colour) => {
  mount(() => <ProfileImage givenName={givenName} familyName={familyName} />);
  expect(component("ProfileImage").textContent).toBe(initials);
  expect(colorOfName(givenName + familyName)).toBe(colour);
});

it("takes an empty id for an image", () => {
  mount(() => <ProfileImage imageId="" givenName="a" />);
  expect(hasComponent("ImgJi")).toBe(true);
});
