import { commonStrings } from "../shared/translations";

export interface StartupLogoProps {
  asciiLogoVisible: boolean;
}

export function StartupLogo({ asciiLogoVisible }: StartupLogoProps) {
  return asciiLogoVisible ? (
    <h1 className="nh3d-startup-title">{commonStrings.appName}</h1>
  ) : null;
}
