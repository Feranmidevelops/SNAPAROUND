import { AccessibilityInfo } from 'react-native';

/**
 * Have VoiceOver or TalkBack read `message` aloud. Use it for news that arrives without moving
 * focus, such as an error, "checking your snap" or the verdict. On iOS it waits for anything
 * already being read (like the button you just pressed) instead of cutting it off.
 */
export function announce(message: string) {
  AccessibilityInfo.announceForAccessibilityWithOptions(message, { queue: true });
}
