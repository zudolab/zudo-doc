// Default boundary for the design-token-panel bootstrap (#4877, #4201).
//
// Chrome reaches loadZdtp(), which imports THIS specifier. This file does not
// import the optional peer or the real loader. A consumer with plugins: []
// (no virtual module to replace this file) still bundles without that peer
// installed.
//
// When bundling is on, the preset plugin replaces this specifier with a
// re-export of the real loader. That is the only edge that reaches the peer.
// A host import of the peer is never aliased.

import { ZDTP_DISABLED_MESSAGE } from "./zdtp-loader-disabled-message.js";

function rejectDisabledZdtpLoader(): never {
  throw new Error(ZDTP_DISABLED_MESSAGE);
}

rejectDisabledZdtpLoader();
