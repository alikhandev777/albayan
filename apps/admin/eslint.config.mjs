import { base, react } from "@albayan/config-eslint";
export default [...base, ...react, { rules: { "react-hooks/exhaustive-deps": "warn" } }];
