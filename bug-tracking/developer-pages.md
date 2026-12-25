# Developer pages

[Back to the overview](../BUG-TRACKING.md)

## Other known bugs

- [ ] **PB-Q-dev-04** The addresses /dev/scratch/001 and /dev/showcase/001 answer everywhere with the frame of a page whose app is not deployed: an empty page called "Jigzi", whose two files are missing. By the source, the scripts of other companies in the frame run all the same. (Behavior of the pages server, which the migration leaves as it is.) **Effect:** An address for developers: nobody is led there. Whoever types it sees an empty page instead of "Not Found!".<br>Code: [spa.rs:514](../backend/pages/src/templates/spa.rs#L514)
- [ ] **PB-Q-dev-05** Any other name below /dev is taken as well: /dev/scratch/002 and /dev/unknown/001, which never existed, answer with the same empty page instead of "Not Found!". (Behavior of the pages server, which the migration leaves as it is. What the local development server does with them was only read in the source.) **Effect:** An address for developers: nobody is led there. Whoever types it sees an empty page instead of "Not Found!".<br>Code: [spa.rs:514](../backend/pages/src/templates/spa.rs#L514)
- [ ] **PB-Q-dev-09** The rest of an address below /dev is taken for the name of the app as it stands: /dev/scratch/001/ (slash at the end), a part too many or a missing one asks for files at an address that does not exist, for example dev/scratch/001//js/index.js. (Behavior of the pages server, which the migration leaves as it is. That the local development server is more lenient was only read in the source.) **Effect:** An address for developers: nobody is led there. Whoever types it sees an empty page instead of "Not Found!".<br>Code: [spa.rs:84](../backend/pages/src/templates/spa.rs#L84)
