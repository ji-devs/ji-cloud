# Servers, releases and tests

[Back to the overview](../BUG-TRACKING.md)

The servers, the releases and the tests, which people using the site do not see directly.

## Other GitHub issues: bugs and tasks

- [ ] **[#1532](https://github.com/ji-devs/ji-cloud/issues/1532)** API server: look into slow cold starts on Cloud Run. **Value: 2**
- [x] **[#2002](https://github.com/ji-devs/ji-cloud/issues/2002)** Release to the live site: build every part, not only the parts that changed. **Value: 2** **Note:** A release now also starts the deploys that GitHub skipped. It runs for the first time at the next release: look at Actions, "Release".
- [ ] **[#2139](https://github.com/ji-devs/ji-cloud/issues/2139)** Stress-test the backend before heavy use. **Value: 2**
- [x] **[#3148](https://github.com/ji-devs/ji-cloud/issues/3148)** Issues on the screenshot server. **Value: 2** **Note:** A screenshot is asked for once, when the author pauses for 3 seconds or leaves the activity, instead of at every letter.
- [x] **[#4381](https://github.com/ji-devs/ji-cloud/issues/4381)** API integration tests fail on unmodified sandbox code. **Value: 2** **Note:** All pass in December 2026 but image::user::create and audio::user::create_returns_created, which need the media storage's keys.
- [ ] **[#2872](https://github.com/ji-devs/ji-cloud/issues/2872)** Add integration tests for Algolia. **Value: 1**
- [ ] **[#3104](https://github.com/ji-devs/ji-cloud/issues/3104)** Add extra authentication for internal access to sandbox. **Value: 1**
- [ ] **[#2606](https://github.com/ji-devs/ji-cloud/issues/2606)** Changed files in Dropbox do not always reach the site (media CDN). **Value: 2** *(needs more information first)*

## Feature requests

- [ ] **[#1781](https://github.com/ji-devs/ji-cloud/issues/1781)** Add a beta/staging version of the site between sandbox and live. **Value: 2**
