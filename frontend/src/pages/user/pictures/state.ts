// The state of the page of the user's own pictures.
import type { UserImage, UserImageUsesResponse } from "../../../contract/index";
import { createAsyncLoader, type AsyncLoader } from "../../../lib/async-loader";
import { createMutable, type Mutable } from "../../../lib/mutable";

/** How far the files that were chosen together are. */
export interface UploadProgress {
  readonly done: number;
  readonly total: number;
}

export type PictureUses = UserImageUsesResponse | "Failed" | null;

export interface OpenPicture {
  readonly picture: UserImage;
  /** Null while they load. */
  readonly uses: Mutable<PictureUses>;
  readonly isDeleting: Mutable<boolean>;
  /** What opened it. The focus goes to its neighbor when the picture is deleted. */
  readonly button: HTMLElement;
}

export interface PicturesState {
  /** Null until the first answer. */
  readonly pictures: Mutable<readonly UserImage[] | "Failed" | null>;
  readonly hasMore: Mutable<boolean>;
  readonly query: Mutable<string>;
  /** The searches and "See more": a new one drops the one before it. */
  readonly loader: AsyncLoader;
  readonly usesLoader: AsyncLoader;
  readonly upload: Mutable<UploadProgress | null>;
  readonly open: Mutable<OpenPicture | null>;
}

export function createPicturesState(): PicturesState {
  return {
    pictures: createMutable<readonly UserImage[] | "Failed" | null>(null),
    hasMore: createMutable(false),
    query: createMutable(""),
    loader: createAsyncLoader(),
    usesLoader: createAsyncLoader(),
    upload: createMutable<UploadProgress | null>(null),
    open: createMutable<OpenPicture | null>(null),
  };
}
