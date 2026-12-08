package edu.findback.member2;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import edu.findback.user.Role;
import edu.findback.user.User;
import edu.findback.user.UserRepository;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

/**
 * The merged Member 2 evidence API: his routes and rules (one baseline, 1+2 submissions, request ids) now
 * behind the app's login, with the user taken from the session and every report limited to its owner.
 */
@SpringBootTest(classes = edu.findback.BackendApplication.class)
@AutoConfigureMockMvc
class Member2EvidenceApiTest {
    @Autowired MockMvc mvc;
    @Autowired UserRepository users;
    @Autowired EvidenceVersionRepository versions;
    @Autowired JdbcTemplate jdbc;

    User alice, bob, staff;
    String report, item;

    @BeforeEach void setup() {
        jdbc.execute("DELETE FROM claimant_item_requests");
        jdbc.execute("DELETE FROM claimant_item_limits");
        jdbc.execute("DELETE FROM evidence_version");
        String tag = UUID.randomUUID().toString().substring(0, 8);
        alice = newUser("m2-alice-" + tag + "@test.example", Role.USER);
        bob = newUser("m2-bob-" + tag + "@test.example", Role.USER);
        staff = newUser("m2-staff-" + tag + "@test.example", Role.ADMIN);
        report = "m2-report-" + tag;
        item = "m2-item-" + tag;
    }

    @AfterEach void cleanup() {
        users.deleteAll(List.of(alice, bob, staff));
        jdbc.execute("DELETE FROM claimant_item_requests");
        jdbc.execute("DELETE FROM claimant_item_limits");
        jdbc.execute("DELETE FROM evidence_version");
    }

    User newUser(String email, Role role) {
        User u = new User(); u.setName(email); u.setEmail(email); u.setRole(role); u.setPasswordHash("{noop}testpassword");
        return users.save(u);
    }

    ResultActions as(User actor, MockHttpServletRequestBuilder request) throws Exception {
        return mvc.perform(request.with(user(actor.getEmail()).roles(actor.getRole().name())).with(csrf()));
    }

    MockHttpServletRequestBuilder json(String path, String body) { return post(path).contentType("application/json").content(body); }

    String baselineBody(String claimantId, String provenance, String serial) {
        return "{\"reportId\":\"" + report + "\",\"claimantId\":\"" + claimantId + "\",\"foundItemId\":\"" + item + "\","
            + "\"provenance\":\"" + provenance + "\",\"serialSuffix\":\"" + serial + "\",\"privateMark\":\"Blue sticker\",\"accessoryDescription\":\"Grey sleeve\"}";
    }

    String correctionBody(String mark) {
        return "{\"serialSuffix\":\"A82F\",\"privateMark\":\"" + mark + "\",\"accessoryDescription\":\"Grey sleeve\",\"reason\":\"Remembered more\"}";
    }

    String supplementBody() {
        return "{\"foundItemId\":\"" + item + "\",\"requestId\":\"" + UUID.randomUUID() + "\"}";
    }

    @Test void baselineBelongsToTheSignedInUserNotTheIdInTheBody() throws Exception {
        as(alice, json("/api/member2/evidence/baseline", baselineBody("someone-else", "CLAIMANT", " a82f "))).andExpect(status().isOk())
            .andExpect(jsonPath("$.versionNumber").value(1)).andExpect(jsonPath("$.provenance").value("CLAIMANT"));
        var saved = versions.findFirstByReportIdOrderByVersionNumberDesc(report).orElseThrow();
        assertEquals(String.valueOf(alice.getId()), saved.getClaimantId());
        assertEquals("A82F", saved.getSerialSuffix());
    }

    @Test void oneBaselineThenTwoRequestedSupplementsAndNoMore() throws Exception {
        as(alice, json("/api/member2/evidence/baseline", baselineBody("x", "CLAIMANT", "A82F"))).andExpect(status().isOk());
        as(alice, json("/api/member2/evidence/baseline", baselineBody("x", "CLAIMANT", "A82F"))).andExpect(status().isConflict())
            .andExpect(jsonPath("$.message").value("A baseline already exists for this report."));
        as(alice, json("/api/member2/evidence/" + report + "/corrections", correctionBody("a"))).andExpect(status().isConflict())
            .andExpect(jsonPath("$.message").value("Request a supplement before submitting one."));
        for (int round = 2; round <= 3; round++) {
            as(alice, json("/api/member2/evidence/" + report + "/supplement-requests", supplementBody())).andExpect(status().isOk());
            as(alice, json("/api/member2/evidence/" + report + "/corrections", correctionBody("mark " + round))).andExpect(status().isOk())
                .andExpect(jsonPath("$.versionNumber").value(round));
        }
        as(alice, json("/api/member2/evidence/" + report + "/supplement-requests", supplementBody())).andExpect(status().isConflict());
        as(alice, get("/api/member2/evidence/" + report + "/versions")).andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(3));
    }

    @Test void aSupplementRequestIdCanOnlyBeUsedOnce() throws Exception {
        as(alice, json("/api/member2/evidence/baseline", baselineBody("x", "CLAIMANT", "A82F"))).andExpect(status().isOk());
        String body = supplementBody();
        as(alice, json("/api/member2/evidence/" + report + "/supplement-requests", body)).andExpect(status().isOk());
        as(alice, json("/api/member2/evidence/" + report + "/corrections", correctionBody("a"))).andExpect(status().isOk());
        as(alice, json("/api/member2/evidence/" + report + "/supplement-requests", body)).andExpect(status().isConflict())
            .andExpect(jsonPath("$.message").value("This supplement request was already used."));
    }

    @Test void otherUsersCannotReadRequestOrChangeSomeoneElsesEvidence() throws Exception {
        as(alice, json("/api/member2/evidence/baseline", baselineBody("x", "CLAIMANT", "A82F"))).andExpect(status().isOk());
        as(bob, get("/api/member2/evidence/" + report + "/versions")).andExpect(status().isNotFound());
        as(bob, json("/api/member2/evidence/" + report + "/supplement-requests", supplementBody())).andExpect(status().isNotFound());
        as(bob, json("/api/member2/evidence/" + report + "/corrections", correctionBody("hijack"))).andExpect(status().isNotFound());
        as(alice, get("/api/member2/evidence/" + report + "/versions")).andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(1));
    }

    @Test void claimingToBeAnotherUserInTheBodyDoesNotGrantAccess() throws Exception {
        as(alice, json("/api/member2/evidence/baseline", baselineBody("x", "CLAIMANT", "A82F"))).andExpect(status().isOk());
        String forged = "{\"claimantId\":\"" + alice.getId() + "\",\"foundItemId\":\"" + item + "\",\"requestId\":\"" + UUID.randomUUID() + "\"}";
        as(bob, json("/api/member2/evidence/" + report + "/supplement-requests", forged)).andExpect(status().isNotFound());
    }

    @Test void onlyStaffMayRecordStaffCorrections() throws Exception {
        as(alice, json("/api/member2/evidence/baseline", baselineBody("x", "STAFF_CORRECTION", "A82F"))).andExpect(status().isForbidden());
        as(staff, json("/api/member2/evidence/baseline", baselineBody("x", "STAFF_CORRECTION", "A82F"))).andExpect(status().isOk())
            .andExpect(jsonPath("$.provenance").value("STAFF_CORRECTION"));
    }

    @Test void invalidEvidenceIsRejectedBeforeAnythingIsSaved() throws Exception {
        as(alice, json("/api/member2/evidence/baseline", baselineBody("x", "CLAIMANT", "AB"))).andExpect(status().isBadRequest());
        as(alice, json("/api/member2/evidence/baseline", baselineBody("x", "ROBOT", "A82F"))).andExpect(status().isBadRequest())
            .andExpect(jsonPath("$.message").value("Provenance must be CLAIMANT, FINDER or STAFF_CORRECTION."));
        assertEquals(0, versions.count());
    }

    @Test void loginAndCsrfAreRequired() throws Exception {
        mvc.perform(json("/api/member2/evidence/baseline", baselineBody("x", "CLAIMANT", "A82F")).with(csrf())).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/member2/evidence/" + report + "/versions")).andExpect(status().isUnauthorized());
        mvc.perform(json("/api/member2/evidence/baseline", baselineBody("x", "CLAIMANT", "A82F"))
            .with(user(alice.getEmail()).roles("USER"))).andExpect(status().isForbidden());
        assertEquals(0, versions.count());
    }

    @Test void theOriginalDoveCompareRouteNowNeedsLogin() throws Exception {
        String body = "{\"ownerSuffix\":\"A82F\",\"finderSuffix\":\"a82f\"}";
        mvc.perform(json("/api/member2/dove/compare", body).with(csrf())).andExpect(status().isUnauthorized());
        as(alice, json("/api/member2/dove/compare", body)).andExpect(status().isOk()).andExpect(jsonPath("$.outcome").value("MATCH"));
        as(alice, json("/api/member2/dove/compare", "{\"ownerSuffix\":\"A82F\",\"finderSuffix\":\"B91K\"}")).andExpect(jsonPath("$.outcome").value("CONTRADICTION"));
    }
}
