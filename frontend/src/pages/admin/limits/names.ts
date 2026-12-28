// What the page calls each limit, what it does, and which limits stand together.
// Consumer: limits.tsx. Cases: limits.test.tsx.
import type { LimitName } from "../../../contract/index";

export interface LimitText {
  readonly name: string;
  /** What the number counts, beside the field. */
  readonly unit: string;
  readonly about?: string;
}

export interface LimitGroup {
  readonly heading: string;
  readonly about?: string;
  readonly limits: readonly LimitName[];
}

const STR_SERVERS = "When the site is busy, it runs on several servers. Each server counts hours for itself, so people can get a little more than these limits.";

export const STR_GROUPS: readonly LimitGroup[] = [
  {
    heading: "File sizes",
    limits: ["pictureMb", "soundMb", "pdfMb", "animationMb", "uploadBoxMb"],
  },
  {
    heading: "Plans",
    about: "Nobody loses a JIG or a resource when you choose a lower number. They just can’t add more.",
    limits: ["jigsWithoutPro", "resourcesOnBasic", "playsPerDayOnFree", "playsWithoutAccount"],
  },
  {
    heading: "Connected AI apps",
    about: "What an app such as Claude can do in one teacher’s account. A day is the last 24 hours.",
    limits: ["appImagesPerDay", "appUploadsPerDay", "appSoundsPerDay", "appActivities", "appResources"],
  },
  {
    heading: "“Generate an image”",
    about: "A day is the last 24 hours. Admins have no daily limits, except through an AI app.",
    limits: ["imagesPerDay", "imagesTotalDollarsPerDay"],
  },
  {
    heading: "Custom Activities",
    about: "An AI checks each upload, which usually costs a few cents. A day is the last 24 hours. Admins have no daily limits, except through an AI app.",
    limits: ["packageFiles", "packageFileMb", "packageMb", "packageTextMb", "packageUploadsPerDay", "packageUserDollarsPerDay", "packageTotalDollarsPerDay"],
  },
  {
    heading: "AI Creator",
    about: STR_SERVERS,
    limits: ["creatorMessagesPerHour", "creatorBuildsPerHour", "creatorSourcesPerHour", "creatorSourcesPerJig", "creatorSourceMb", "creatorPdfsMb"],
  },
  {
    heading: "Word Puzzles and Say It",
    about: STR_SERVERS,
    limits: ["wordPuzzlesSuggestionsPerHour", "sayItSuggestionsPerHour", "sayItNetworkPerHour", "sayItTotalPerHour", "sayItRecordingMb"],
  },
  {
    heading: "KidZones and JIG codes",
    limits: ["classStudents", "studentFiles", "studentPictureMb", "studentRecordingMb", "studentRecordingSeconds", "jigCodeDays"],
  },
  {
    heading: "Student sign-in",
    about: "These protect students’ accounts. If they’re too strict, a class can’t sign in. If they’re too loose, somebody can guess a password.",
    limits: ["studentPasswordTries", "studentPasswordWaitMinutes", "studentNetworkMisses", "studentIdleMinutes", "studentSignedInHours"],
  },
];

export const STR_LIMITS: Readonly<Record<LimitName, LimitText>> = {
  pictureMb: { name: "Largest picture", unit: "MB" },
  soundMb: { name: "Largest sound file", unit: "MB" },
  pdfMb: { name: "Largest PDF", unit: "MB" },
  animationMb: { name: "Largest animation", unit: "MB", about: "Also counts for a picture from another website. A file from somebody’s computer can’t be larger than about 30 MB, whatever you choose here." },
  uploadBoxMb: { name: "Largest file in an upload box", unit: "MB", about: "The boxes for resources, course units, sounds, profile pictures, and the pictures of circles and schools. If a limit above is lower, that one counts." },

  jigsWithoutPro: { name: "JIGs without the Pro plan", unit: "JIGs", about: "How many JIGs a teacher on Free or Basic can have, and how many can be published. The same number counts for courses." },
  resourcesOnBasic: { name: "Resources on the Basic plan", unit: "resources" },
  playsPerDayOnFree: { name: "Playing on the Free plan", unit: "JIGs a day" },
  playsWithoutAccount: { name: "Playing without an account", unit: "JIGs", about: "After that, the player asks people to sign up." },

  appImagesPerDay: { name: "Pictures made with AI", unit: "a day", about: "Counts pictures that the teacher makes in the editor too." },
  appUploadsPerDay: { name: "New pictures", unit: "a day", about: "Counts every new picture of the teacher, also those from the editor." },
  appSoundsPerDay: { name: "Sound files", unit: "a day" },
  appActivities: { name: "Activities in one JIG", unit: "activities", about: "Teachers can add more themselves." },
  appResources: { name: "Files and links for the teacher in one JIG", unit: "files and links" },

  imagesPerDay: { name: "Times that one person can use it", unit: "a day", about: "Each time makes 4 images to choose from." },
  imagesTotalDollarsPerDay: { name: "Cost of everybody’s images", unit: "dollars a day" },

  packageFiles: { name: "Files in one activity", unit: "files" },
  packageFileMb: { name: "Largest file in an activity", unit: "MB" },
  packageMb: { name: "All files of an activity together", unit: "MB", about: "Counts for a zip too." },
  packageTextMb: { name: "Code and text in an activity", unit: "MB", about: "The AI reads all of it, so more makes the check slower and more expensive." },
  packageUploadsPerDay: { name: "Uploads by one person", unit: "a day", about: "The source of an activity counts separately." },
  packageUserDollarsPerDay: { name: "Cost of one person’s checks", unit: "dollars a day" },
  packageTotalDollarsPerDay: { name: "Cost of everybody’s checks", unit: "dollars a day" },

  creatorMessagesPerHour: { name: "Messages from one person", unit: "an hour" },
  creatorBuildsPerHour: { name: "JIGs made for one person", unit: "an hour" },
  creatorSourcesPerHour: { name: "Files and links from one person", unit: "an hour" },
  creatorSourcesPerJig: { name: "Files and links for one JIG", unit: "files and links" },
  creatorSourceMb: { name: "Largest file or web page", unit: "MB" },
  creatorPdfsMb: { name: "All PDFs for one JIG together", unit: "MB" },

  wordPuzzlesSuggestionsPerHour: { name: "Word Puzzles: suggestions for one person", unit: "an hour" },
  sayItSuggestionsPerHour: { name: "Say It: suggestions for one person", unit: "an hour" },
  sayItNetworkPerHour: { name: "Say It: recordings from one network", unit: "an hour", about: "A whole school is often one network. A class of 30 that says 10 words twice makes 600 recordings." },
  sayItTotalPerHour: { name: "Say It: recordings from everybody", unit: "an hour", about: "Google charges for every recording." },
  sayItRecordingMb: { name: "Say It: largest recording", unit: "MB" },

  classStudents: { name: "Students in one KidZone", unit: "students" },
  studentFiles: { name: "Pictures and recordings of one student", unit: "files", about: "How many a student can keep in all." },
  studentPictureMb: { name: "Largest picture from a student", unit: "MB" },
  studentRecordingMb: { name: "Largest recording from a student", unit: "MB" },
  studentRecordingSeconds: { name: "Longest recording by a student", unit: "seconds", about: "For longer recordings, the largest recording may need more MB too." },
  jigCodeDays: { name: "How long a JIG code works", unit: "days", about: "Counts for new codes." },

  studentPasswordTries: { name: "Wrong passwords before a student has to wait", unit: "tries" },
  studentPasswordWaitMinutes: { name: "How long they wait", unit: "minutes" },
  studentNetworkMisses: { name: "Wrong codes and passwords from one network", unit: "in 15 minutes", about: "After that, the whole network has to wait. A school is often one network." },
  studentIdleMinutes: { name: "Signed out after doing nothing", unit: "minutes" },
  studentSignedInHours: { name: "Signed out anyway", unit: "hours", about: "After that, students sign in again, even if they were busy." },
};
