import { createConsentAcceptance } from "../../../../../../server/account/consent-acceptance.ts";

const handle = createConsentAcceptance();
export { handle as GET, handle as POST };
