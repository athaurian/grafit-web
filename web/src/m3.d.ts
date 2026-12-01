import type { CSSProperties, ReactNode, Ref } from "react";

interface M3Props {
  children?: ReactNode;
  className?: string;
  style?: CSSProperties;
  slot?: string;
  ref?: Ref<HTMLElement>;
  [key: string]: unknown;
}

declare module "react" {
  namespace JSX {
    interface IntrinsicElements {
      "md-dialog": M3Props;
      "md-icon-button": M3Props;
      "md-outlined-button": M3Props;
      "md-text-button": M3Props;
      "md-outlined-text-field": M3Props;
      "md-menu": M3Props;
      "md-menu-item": M3Props;
      "md-tabs": M3Props;
      "md-primary-tab": M3Props;
      "md-switch": M3Props;
    }
  }
}
