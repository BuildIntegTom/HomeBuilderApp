import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
  ]),
  {
    rules: {
      /* ⚠ **The code was right and the gate was wrong.** Four findings in
         `page.tsx` were all one idiom: omit a key by destructuring it out and
         spreading the rest — `const { lockedWidthIn: _released, ...rest } = s`
         — which is how this app drops an optional field from a panel slot
         without mutating it. The named binding is unused BY DESIGN; that is
         the whole mechanism, and the leading underscore already says so.

         `ignoreRestSiblings` exempts exactly that: a binding that sits
         alongside a rest element in the same destructuring pattern. It does
         NOT loosen the rule anywhere else — an ordinary unused variable,
         import or parameter still reports. Chosen over an
         `^_` ignore pattern for that reason: the pattern would have let any
         variable escape the rule just by being renamed. */
      "@typescript-eslint/no-unused-vars": ["error", { ignoreRestSiblings: true }],
    },
  },
]);

export default eslintConfig;
