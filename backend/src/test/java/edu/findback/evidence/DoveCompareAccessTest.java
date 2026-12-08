package edu.findback.evidence;

import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

/** The carried-over DOVE compare endpoint must stay staff-only, authenticated and CSRF-protected. */
@SpringBootTest(classes = edu.findback.BackendApplication.class)
@AutoConfigureMockMvc
class DoveCompareAccessTest {
    @Autowired MockMvc mvc;

    private static final String PATH = "/api/evidence/staff/dove/compare";
    private static final String BODY = "{\"ownerSuffix\":\"A82F\",\"finderSuffix\":\"a82f\"}";

    private MockHttpServletRequestBuilder request() {
        return post(PATH).contentType("application/json").content(BODY);
    }

    @Test void staffGetsTheComparisonResult() throws Exception {
        mvc.perform(request().with(user("staff@test.example").roles("ADMIN")).with(csrf()))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.outcome").value("MATCH"));
    }

    @Test void staffGetsContradictionForDifferentSuffixes() throws Exception {
        mvc.perform(post(PATH).contentType("application/json").content("{\"ownerSuffix\":\"A82F\",\"finderSuffix\":\"B91K\"}")
                .with(user("staff@test.example").roles("ADMIN")).with(csrf()))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.outcome").value("CONTRADICTION"));
    }

    @Test void ordinaryUsersAreForbidden() throws Exception {
        mvc.perform(request().with(user("student@test.example").roles("USER")).with(csrf()))
            .andExpect(status().isForbidden());
    }

    @Test void anonymousRequestsAreRejected() throws Exception {
        mvc.perform(request().with(csrf())).andExpect(status().isUnauthorized());
    }

    @Test void staffRequestWithoutCsrfTokenIsRejected() throws Exception {
        mvc.perform(request().with(user("staff@test.example").roles("ADMIN"))).andExpect(status().isForbidden());
    }
}
