package edu.findback.evidence;

import static org.junit.jupiter.api.Assertions.assertEquals;

import org.junit.jupiter.api.Test;

/** Member 2's six standalone DoveControllerTest cases, ported to the integrated controller. */
class DoveCompareControllerTest {

    private final DoveCompareController controller = new DoveCompareController();

    private String outcome(String owner, String finder) {
        return controller.compare(new DoveCompareController.CompareRequest(owner, finder)).outcome();
    }

    @Test void matchingSuffixesReturnMatch() { assertEquals("MATCH", outcome("A82F", "A82F")); }

    @Test void differentSuffixesReturnContradiction() { assertEquals("CONTRADICTION", outcome("A82F", "B91K")); }

    @Test void missingSuffixReturnsUnknown() { assertEquals("UNKNOWN", outcome("A82F", "")); }

    @Test void invalidSuffixReturnsUnknown() { assertEquals("UNKNOWN", outcome("AB", "A82F")); }

    @Test void spacesAndLowercaseAreNormalized() { assertEquals("MATCH", outcome(" a82f ", "A82F")); }

    @Test void missingRequestReturnsUnknown() { assertEquals("UNKNOWN", controller.compare(null).outcome()); }

    @Test void nullSuffixesReturnUnknownNotAMatch() { assertEquals("UNKNOWN", outcome(null, null)); }

    @Test void fiveCharacterSuffixIsInvalidEvenIfItsPrefixMatches() { assertEquals("UNKNOWN", outcome("A82F1", "A82F")); }
}
