import assert from "node:assert/strict";
import test from "node:test";
import { ageOn, validateAdminAction, validateSignup, validateSubmission } from "../src/validate.js";

const adult = {
  first_name: "Niamh",
  last_name: "O'Brien",
  email: " Niamh@School.ie ",
  date_of_birth: "2007-11-21",
  school: "Coláiste Iognáid",
  dietary_needs: "",
  allergies: "Nuts",
  tshirt_size: "M",
  how_heard: "A poster in school",
  photo_consent: "yes",
};

test("age boundaries on the event date", () => {
  assert.equal(ageOn("2007-11-21"), 19);
  assert.equal(ageOn("2006-11-22"), 19);
  assert.equal(ageOn("2006-11-21"), 20);
  assert.equal(ageOn("2008-11-21"), 18);
  assert.equal(ageOn("2008-11-22"), 17);
});

test("accepts a 19-year-old and normalises the email", () => {
  const result = validateSignup(adult);
  assert.equal(result.ok, true, JSON.stringify(result.errors));
  assert.equal(result.value.email, "niamh@school.ie");
  assert.equal(result.value.firstName, "Niamh");
  assert.equal(result.value.lastName, "O'Brien");
  assert.equal(result.value.photoConsent, true);
  assert.equal(result.value.allergies, "Nuts");
  assert.equal(result.value.dietaryNeeds, null);
  assert.equal(result.value.guardianName, null);
  assert.equal(result.value.tshirtSize, "M");
});

test("requires a guardian for students under 18 on the day", () => {
  const under = validateSignup({ ...adult, date_of_birth: "2008-11-22", photo_consent: "" });
  assert.equal(under.ok, false);
  assert.ok(under.errors.some((error) => error.field === "guardian_name"));
  assert.equal(under.values.photo_consent, false);

  const withGuardian = validateSignup({
    ...adult,
    date_of_birth: "2008-11-22",
    guardian_name: "Aoife O'Brien",
    guardian_email: "Aoife@Example.com",
    guardian_phone: "+353 87 123 4567",
  });
  assert.equal(withGuardian.ok, true, JSON.stringify(withGuardian.errors));
  assert.equal(withGuardian.value.guardianEmail, "aoife@example.com");
  assert.equal(withGuardian.value.guardianPhone, "+353 87 123 4567");
});

test("does not require a guardian at 18", () => {
  const result = validateSignup({ ...adult, date_of_birth: "2008-11-21" });
  assert.equal(result.ok, true, JSON.stringify(result.errors));
  assert.equal(result.value.guardianName, null);
});

test("rejects students who are already 20 on the day", () => {
  const result = validateSignup({ ...adult, date_of_birth: "2006-11-21" });
  assert.equal(result.ok, false);
  assert.equal(result.errors[0].field, "date_of_birth");
});

test("rejects a bad email, a fake date, and an unknown shirt size", () => {
  const result = validateSignup({
    ...adult,
    email: "not-an-email",
    date_of_birth: "2026-02-31",
    tshirt_size: "tiny",
    first_name: "",
  });
  const fields = result.errors.map((error) => error.field);
  assert.ok(fields.includes("email"));
  assert.ok(fields.includes("date_of_birth"));
  assert.ok(fields.includes("tshirt_size"));
  assert.ok(fields.includes("first_name"));
});

const project = {
  first_name: "Cristian",
  last_name: "Rotariu",
  email: "Cristian@Example.com",
  birthday: "2008-04-02",
  code_url: "https://github.com/cristian/project",
  playable_url: "https://project.example.com/demo",
  screenshot_url: "https://images.example.com/shot.png",
  description: "A short voice guide that helps students pick a workshop.",
  team_members: "Cristian Rotariu",
  address1: "15 Market St",
  address2: "",
  city: "Galway",
  state: "",
  country: "Ireland",
  zip: "H91 TCX3",
};

function ship(input, options = {}) {
  const { identity, ...rest } = options;
  return validateSubmission(input, {
    ...rest,
    identity: identity || {
      givenName: input.first_name,
      familyName: input.last_name,
      email: input.email,
      birthdate: input.birthday,
      address1: input.address1,
      address2: input.address2,
      city: input.city,
      state: input.state,
      country: input.country,
      zip: input.zip,
      phone: input.phone,
      slackId: input.slack_id,
      verificationStatus: input.verification_status,
    },
  });
}

test("accepts a project submission and keeps optional address lines empty", () => {
  const result = ship({
    ...project,
    first_name: "Spoofed",
    github_username: "@cristian",
    hackatime_id: "hack_123",
  }, {
    identity: {
      givenName: "Cristian",
      familyName: "Rotariu",
      email: "Cristian@Example.com",
      birthdate: "2008-04-02",
      address1: "15 Market St",
      city: "Galway",
      country: "Ireland",
      zip: "H91 TCX3",
      phone: "+353871234567",
      slackId: "U123",
      verificationStatus: "verified",
    },
  });
  assert.equal(result.ok, true, JSON.stringify(result.errors));
  assert.equal(result.value.email, "cristian@example.com");
  assert.equal(result.value.githubUsername, null);
  assert.equal(result.value.hackatimeId, null);
  assert.equal(result.value.projectName, "project");
  assert.equal(result.value.address1, "15 Market St");
  assert.equal(result.value.address2, null);
  assert.equal(result.value.city, "Galway");
  assert.equal(result.value.state, null);
  assert.equal(result.value.country, "Ireland");
  assert.equal(result.value.zip, "H91 TCX3");
  assert.equal(result.value.birthday, "2008-04-02");
  assert.equal(result.value.firstName, "Cristian");
  assert.equal(result.value.phone, "+353871234567");
  assert.equal(result.value.slackId, "U123");
  assert.equal(result.value.verificationStatus, "verified");
  assert.equal(result.value.elevenLabsUse, "");
  assert.equal(result.value.youthImpact, "");
  assert.equal(result.value.howHeard, "");
  assert.equal(result.value.doingWell, "");
  assert.equal(result.value.improve, "");
});

test("a missing Hack Club address does not block the project", () => {
  const result = ship({
    ...project,
    address1: " ",
    city: "",
    country: "",
    zip: "",
  });
  assert.equal(result.ok, true, JSON.stringify(result.errors));
  assert.equal(result.value.address1, null);
  assert.equal(result.value.city, null);
  assert.equal(result.value.country, null);
  assert.equal(result.value.zip, null);
});

test("accepts an uploaded screenshot without a screenshot URL", () => {
  const result = ship({ ...project, screenshot_url: "" }, { hasScreenshot: true });
  assert.equal(result.ok, true, JSON.stringify(result.errors));
  assert.equal(result.value.screenshotUrl, null);
});

test("requires a screenshot file or a public screenshot URL", () => {
  const result = ship({ ...project, screenshot_url: "" });
  assert.equal(result.ok, false);
  assert.ok(result.errors.some((error) => error.field === "screenshot"));
});

test("ignores a GitHub profile URL because the form does not ask for one", () => {
  const result = ship({
    ...project,
    github_username: "https://github.com/EveKen/",
  });
  assert.equal(result.ok, true, JSON.stringify(result.errors));
  assert.equal(result.value.githubUsername, null);
});

test("a decision needs a short reason, and hours are required only when sending an approval to the YSWS table", () => {
  const missing = validateAdminAction({ decision: "approve", note: "  " });
  assert.equal(missing.ok, false);
  assert.equal(missing.errors[0].field, "note");

  const plain = validateAdminAction({ decision: "approve", note: "Ship it." });
  assert.equal(plain.ok, true, JSON.stringify(plain.errors));
  assert.equal(plain.note, "Ship it.");
  assert.equal(plain.approvedHours, null);

  const needsHours = validateAdminAction({ decision: "approve", note: "Ship it." }, { requireHours: true });
  assert.equal(needsHours.ok, false);
  assert.equal(needsHours.errors[0].field, "approved_hours");

  const changes = validateAdminAction(
    { decision: "changes", note: "Demo link 404s." },
    { requireHours: true },
  );
  assert.equal(changes.ok, true, JSON.stringify(changes.errors));
  assert.equal(changes.decision, "changes");

  const withHours = validateAdminAction(
    { decision: "reject", note: "Not finished yet.", approved_hours: "" },
    { requireHours: true },
  );
  assert.equal(withHours.ok, true, JSON.stringify(withHours.errors));
  assert.equal(withHours.decision, "reject");
  assert.equal(withHours.note, "Not finished yet.");
});

test("rejects submission links that are not public http(s) urls", () => {
  const result = ship({
    ...project,
    code_url: "javascript:alert(1)",
    playable_url: "localhost/demo",
    screenshot_url: "https://user:pass@images.example.com/a.png",
    description: "too short",
  });
  const fields = result.errors.map((error) => error.field);
  assert.ok(fields.includes("code_url"));
  assert.ok(fields.includes("playable_url"));
  assert.ok(fields.includes("screenshot_url"));
  assert.ok(fields.includes("description"));
});
