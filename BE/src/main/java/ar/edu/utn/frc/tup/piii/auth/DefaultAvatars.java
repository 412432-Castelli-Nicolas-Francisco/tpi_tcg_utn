package ar.edu.utn.frc.tup.piii.auth;

import java.util.List;
import java.util.concurrent.ThreadLocalRandom;

/**
 * Single source of truth for the built-in trainer avatars served from the
 * frontend ({@code FE/public/avatars/}). New accounts get one assigned at
 * random so nobody starts without an avatar.
 */
public final class DefaultAvatars {

    public static final List<String> AVATARS = List.of(
            "/avatars/icon0001_f00_s0.png",
            "/avatars/icon0004_f00_s0.png",
            "/avatars/icon0007_f00_s0.png",
            "/avatars/icon0025_f00_s0.png",
            "/avatars/icon0039_f00_s0.png",
            "/avatars/icon0054_f00_s0.png",
            "/avatars/icon0094_f00_s0.png",
            "/avatars/icon0492_f00_s0.png"
    );

    private DefaultAvatars() {
    }

    /** Returns one of the built-in avatar paths at random. */
    public static String random() {
        return AVATARS.get(ThreadLocalRandom.current().nextInt(AVATARS.size()));
    }
}
