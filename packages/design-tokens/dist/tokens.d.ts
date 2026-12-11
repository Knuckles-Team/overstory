/**
 * @file tokens.ts
 * @description Typed view of the canonical Arbora design tokens.
 * Generated from packages/design-tokens/tokens.json (DTCG 2025.10).
 * Do not edit by hand; run `pnpm tokens:generate` in the overstory repository.
 */
/** One design token: its light value and optional dark-theme override. */
export interface DesignToken {
    readonly light: string;
    readonly dark?: string;
}
/** Canonical token map: group, then token name, then theme values. */
export declare const designTokens: {
    readonly color: {
        readonly background: {
            readonly light: "#e9ede5";
            readonly dark: "#121c17";
        };
        readonly foreground: {
            readonly light: "#111111";
            readonly dark: "#f1f5eb";
        };
        readonly card: {
            readonly light: "#f7f8f2";
            readonly dark: "#1c2a22";
        };
        readonly 'card-foreground': {
            readonly light: "#111111";
            readonly dark: "#f1f5eb";
        };
        readonly popover: {
            readonly light: "#ffffff";
            readonly dark: "#27372d";
        };
        readonly 'popover-foreground': {
            readonly light: "#111111";
            readonly dark: "#f1f5eb";
        };
        readonly primary: {
            readonly light: "#04bd88";
            readonly dark: "#04bd88";
        };
        readonly 'primary-foreground': {
            readonly light: "#16251a";
            readonly dark: "#16251a";
        };
        readonly secondary: {
            readonly light: "#e6ebe1";
            readonly dark: "#16231c";
        };
        readonly 'secondary-foreground': {
            readonly light: "#111111";
            readonly dark: "#d0dbcb";
        };
        readonly muted: {
            readonly light: "#e6ebe1";
            readonly dark: "#16231c";
        };
        readonly 'muted-foreground': {
            readonly light: "#111111";
            readonly dark: "#aabaa5";
        };
        readonly accent: {
            readonly light: "#dde9d8";
            readonly dark: "#314a35";
        };
        readonly 'accent-foreground': {
            readonly light: "#111111";
            readonly dark: "#e4eedc";
        };
        readonly destructive: {
            readonly light: "#963f37";
            readonly dark: "#f0b0a6";
        };
        readonly 'destructive-foreground': {
            readonly light: "#ffffff";
            readonly dark: "#381914";
        };
        readonly border: {
            readonly light: "#c5cfc1";
            readonly dark: "#405344";
        };
        readonly input: {
            readonly light: "#738170";
            readonly dark: "#829680";
        };
        readonly ring: {
            readonly light: "#245f70";
            readonly dark: "#9acfe1";
        };
        readonly 'chart-1': {
            readonly light: "#3e634f";
            readonly dark: "#adc99f";
        };
        readonly 'chart-2': {
            readonly light: "#2a5c75";
            readonly dark: "#a8d3e8";
        };
        readonly 'chart-3': {
            readonly light: "#78520a";
            readonly dark: "#edd08a";
        };
        readonly 'chart-4': {
            readonly light: "#963f37";
            readonly dark: "#f0b0a6";
        };
        readonly 'chart-5': {
            readonly light: "#655946";
            readonly dark: "#d6c8ae";
        };
        readonly sugar: {
            readonly light: "#f7f8f2";
            readonly dark: "#1c2a22";
        };
        readonly sidebar: {
            readonly light: "#f7f8f2";
            readonly dark: "#1c2a22";
        };
        readonly 'sidebar-foreground': {
            readonly light: "#111111";
            readonly dark: "#f1f5eb";
        };
        readonly 'sidebar-primary': {
            readonly light: "#04bd88";
            readonly dark: "#04bd88";
        };
        readonly 'sidebar-primary-foreground': {
            readonly light: "#16251a";
            readonly dark: "#16251a";
        };
        readonly 'sidebar-accent': {
            readonly light: "#dde9d8";
            readonly dark: "#314a35";
        };
        readonly 'sidebar-accent-foreground': {
            readonly light: "#111111";
            readonly dark: "#e4eedc";
        };
        readonly 'sidebar-border': {
            readonly light: "#c5cfc1";
            readonly dark: "#405344";
        };
        readonly 'sidebar-ring': {
            readonly light: "#245f70";
            readonly dark: "#9acfe1";
        };
        readonly 'pydantic-brand': {
            readonly light: "var(--primary)";
        };
        readonly 'surface-raised': {
            readonly light: "#ffffff";
            readonly dark: "#27372d";
        };
        readonly 'text-secondary': {
            readonly light: "#111111";
            readonly dark: "#d0dbcb";
        };
        readonly 'material-edge': {
            readonly light: "#ffffff";
            readonly dark: "#829680";
        };
        readonly 'atmosphere-sage': {
            readonly light: "#b5c5ab";
            readonly dark: "#243d2e";
        };
        readonly 'atmosphere-light': {
            readonly light: "#faf3de";
            readonly dark: "#343c29";
        };
        readonly 'glass-field-floor': {
            readonly light: "#45685b";
            readonly dark: "#152d25";
        };
        readonly 'glass-field-light': {
            readonly light: "#fff9df";
            readonly dark: "#627263";
        };
        readonly 'glass-field-blue': {
            readonly light: "#87aaba";
            readonly dark: "#324d60";
        };
        readonly 'glass-primary': {
            readonly light: "#f7f8f2";
            readonly dark: "#1c2a22";
        };
        readonly 'glass-reading': {
            readonly light: "#ffffff";
            readonly dark: "#1c2a22";
        };
        readonly 'glass-edge': {
            readonly light: "rgb(255 255 255 / 76%)";
            readonly dark: "rgb(213 234 216 / 30%)";
        };
        readonly 'glass-line': {
            readonly light: "rgb(55 82 68 / 24%)";
            readonly dark: "rgb(189 211 190 / 28%)";
        };
        readonly 'glass-muted': {
            readonly light: "#111111";
            readonly dark: "#e1ebdc";
        };
        readonly 'status-info': {
            readonly light: "#2a5c75";
            readonly dark: "#a8d3e8";
        };
        readonly 'status-info-surface': {
            readonly light: "#e0edf2";
            readonly dark: "#213c49";
        };
        readonly 'status-warning': {
            readonly light: "#78520a";
            readonly dark: "#edd08a";
        };
        readonly 'status-warning-surface': {
            readonly light: "#f5eac8";
            readonly dark: "#45391f";
        };
        readonly 'status-success': {
            readonly light: "#346447";
            readonly dark: "#b5d6a8";
        };
        readonly 'status-success-surface': {
            readonly light: "#e0ecdd";
            readonly dark: "#2b422d";
        };
        readonly 'status-danger-surface': {
            readonly light: "#f6e2dd";
            readonly dark: "#4a2c28";
        };
    };
    readonly material: {
        readonly 'shell-alpha': {
            readonly light: "32%";
            readonly dark: "72%";
        };
        readonly 'glass-chrome': {
            readonly light: "rgb(247 248 242 / 82%)";
            readonly dark: "rgb(22 33 27 / 86%)";
        };
        readonly 'glass-secondary': {
            readonly light: "rgb(247 248 242 / 82%)";
            readonly dark: "rgb(22 33 27 / 86%)";
        };
        readonly 'glass-blur': {
            readonly light: "16px";
        };
        readonly 'glass-control': {
            readonly light: "rgb(255 255 252 / 92%)";
            readonly dark: "rgb(35 55 44 / 94%)";
        };
        readonly 'button-neutral': {
            readonly light: "rgb(184 207 185 / 64%)";
            readonly dark: "rgb(61 86 66 / 88%)";
        };
        readonly 'button-neutral-hover': {
            readonly light: "rgb(173 201 177 / 78%)";
            readonly dark: "rgb(67 94 72 / 92%)";
        };
        readonly 'button-neutral-active': {
            readonly light: "rgb(159 191 164 / 84%)";
            readonly dark: "rgb(73 101 78 / 96%)";
        };
        readonly 'button-neutral-foreground': {
            readonly light: "#111111";
            readonly dark: "#f1f5eb";
        };
        readonly 'button-primary': {
            readonly light: "rgb(4 189 136 / 96%)";
            readonly dark: "rgb(4 189 136 / 96%)";
        };
        readonly 'button-primary-hover': {
            readonly light: "rgb(3 170 122 / 98%)";
            readonly dark: "rgb(20 205 152 / 98%)";
        };
    };
    readonly shadow: {
        readonly 'material-shadow': {
            readonly light: "0 2px 8px rgb(31 42 36 / 6%), inset 0 1px 0 rgb(255 255 255 / 80%)";
            readonly dark: "0 2px 8px rgb(0 0 0 / 16%), inset 0 1px 0 rgb(241 245 235 / 8%)";
        };
        readonly 'glass-shadow': {
            readonly light: "0 1px 2px rgb(30 52 41 / 8%), 0 4px 16px rgb(30 52 41 / 6%)";
            readonly dark: "0 1px 2px rgb(0 8 4 / 30%), 0 4px 16px rgb(0 8 4 / 20%)";
        };
        readonly 'elevation-0': {
            readonly light: "none";
        };
        readonly 'elevation-1': {
            readonly light: "0 1px 2px rgb(20 32 26 / 8%)";
        };
        readonly 'elevation-2': {
            readonly light: "0 4px 12px rgb(20 32 26 / 10%), 0 1px 2px rgb(20 32 26 / 6%)";
        };
        readonly 'elevation-3': {
            readonly light: "0 16px 40px rgb(20 32 26 / 16%), 0 2px 6px rgb(20 32 26 / 8%)";
        };
    };
    readonly typography: {
        readonly 'text-meta': {
            readonly light: "0.75rem";
        };
        readonly 'text-meta-leading': {
            readonly light: "1rem";
        };
        readonly 'text-ui': {
            readonly light: "0.875rem";
        };
        readonly 'text-ui-leading': {
            readonly light: "1.25rem";
        };
        readonly 'text-body': {
            readonly light: "1rem";
        };
        readonly 'text-body-leading': {
            readonly light: "1.5rem";
        };
        readonly 'text-title': {
            readonly light: "1.125rem";
        };
        readonly 'text-title-leading': {
            readonly light: "1.5rem";
        };
        readonly 'text-heading': {
            readonly light: "1.375rem";
        };
        readonly 'text-heading-leading': {
            readonly light: "1.75rem";
        };
        readonly 'text-display': {
            readonly light: "1.75rem";
        };
        readonly 'text-display-leading': {
            readonly light: "2.25rem";
        };
        readonly 'measure-reading': {
            readonly light: "72ch";
        };
    };
    readonly spacing: {
        readonly 'space-1': {
            readonly light: "0.25rem";
        };
        readonly 'space-2': {
            readonly light: "0.5rem";
        };
        readonly 'space-3': {
            readonly light: "0.75rem";
        };
        readonly 'space-4': {
            readonly light: "1rem";
        };
        readonly 'space-6': {
            readonly light: "1.5rem";
        };
        readonly 'space-8': {
            readonly light: "2rem";
        };
        readonly 'target-min': {
            readonly light: "1.5rem";
        };
        readonly 'target-comfortable': {
            readonly light: "2.75rem";
        };
        readonly 'control-height': {
            readonly light: "2.25rem";
        };
        readonly 'record-height': {
            readonly light: "3.25rem";
        };
        readonly 'panel-padding': {
            readonly light: "0.75rem";
        };
    };
    readonly radius: {
        readonly radius: {
            readonly light: "0.75rem";
        };
        readonly 'radius-control': {
            readonly light: "0.5rem";
        };
        readonly 'radius-surface': {
            readonly light: "0.75rem";
        };
        readonly 'radius-chrome': {
            readonly light: "1rem";
        };
    };
    readonly motion: {
        readonly 'motion-fast': {
            readonly light: "150ms";
        };
        readonly 'motion-context': {
            readonly light: "180ms";
        };
        readonly 'motion-panel': {
            readonly light: "220ms";
        };
        readonly 'motion-exit': {
            readonly light: "160ms";
        };
        readonly 'motion-ease': {
            readonly light: "cubic-bezier(0.2, 0, 0, 1)";
        };
        readonly 'motion-ease-enter': {
            readonly light: "cubic-bezier(0, 0, 0, 1)";
        };
        readonly 'motion-ease-exit': {
            readonly light: "cubic-bezier(0.3, 0, 1, 1)";
        };
    };
};
export type DesignTokenGroup = keyof typeof designTokens;
/** CSS custom properties for one theme, keyed by full custom property name. */
export declare function cssCustomProperties(theme: 'light' | 'dark'): Record<string, string>;
