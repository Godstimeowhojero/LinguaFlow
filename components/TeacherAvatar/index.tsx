import { Component, lazy, Suspense, type ComponentType, type ReactNode } from 'react';
import { Platform } from 'react-native';

import { TeacherAvatar2D } from './TeacherAvatar2D';

import type { TeacherAvatarRendererProps } from '@/lib/avatar/types';

/**
 * The teacher avatar. Screens render this and never a specific renderer —
 * the renderer behind it is swappable (see TeacherAvatarRendererProps in
 * lib/avatar/types.ts).
 *
 * Native → the 3D GLB renderer, lazy-loaded so three/R3F never evaluate on
 * routes without the teacher; while loading (and on web, where R3F's native
 * Canvas isn't supported) the 2D renderer shows the same states. Any 3D
 * runtime failure (GL context, GLB load, driver quirks) silently falls back
 * to 2D — the teacher never disappears, only loses a dimension.
 */
const TeacherAvatar3D: ComponentType<TeacherAvatarRendererProps> | null =
  Platform.OS === 'web' ? null : lazy(() => import('./TeacherAvatar3D'));

export function TeacherAvatar(props: TeacherAvatarRendererProps) {
  if (!TeacherAvatar3D) return <TeacherAvatar2D {...props} />;
  const fallback = <TeacherAvatar2D {...props} />;
  return (
    <Avatar3DBoundary fallback={fallback}>
      <Suspense fallback={fallback}>
        <TeacherAvatar3D {...props} />
      </Suspense>
    </Avatar3DBoundary>
  );
}

/** Like components/ErrorBoundary but silent: no error UI, just the 2D
 * renderer — a broken 3D stack must never break the lesson. */
class Avatar3DBoundary extends Component<
  { fallback: ReactNode; children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };

  static getDerivedStateFromError(): { failed: boolean } {
    return { failed: true };
  }

  componentDidCatch(error: unknown) {
    console.warn('TeacherAvatar3D failed — using 2D fallback', error);
  }

  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}
