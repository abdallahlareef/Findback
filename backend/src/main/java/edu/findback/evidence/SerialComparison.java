package edu.findback.evidence;

import java.util.Locale;

/**
 * Serial-suffix comparison from Member 2's standalone DOVE prototype ({@code member2-backend}).
 * A pure function: it compares two values and touches no stored data. A suffix is exactly four ASCII
 * letters or digits; case and surrounding spaces are ignored. Anything else is UNKNOWN, never a match.
 */
public final class SerialComparison {
    public enum Outcome { MATCH, UNKNOWN, CONTRADICTION }

    private SerialComparison() {}

    public static Outcome compare(String owner, String finder) {
        String a = normalize(owner), b = normalize(finder);
        if (!valid(a) || !valid(b)) return Outcome.UNKNOWN;
        return a.equals(b) ? Outcome.MATCH : Outcome.CONTRADICTION;
    }

    private static String normalize(String value) {
        return value == null ? "" : value.trim().toUpperCase(Locale.ROOT);
    }

    private static boolean valid(String value) {
        return value.matches("[A-Z0-9]{4}");
    }
}
