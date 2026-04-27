import { loadAvatarProfile, saveAvatarProfile, type AvatarProfile } from "./avatarProfile";

export const SaveManager = {
  loadProfile(): AvatarProfile {
    return loadAvatarProfile();
  },

  saveProfile(profile: AvatarProfile): void {
    saveAvatarProfile(profile);
  }
};