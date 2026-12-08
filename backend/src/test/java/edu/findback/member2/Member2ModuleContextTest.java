package edu.findback.member2;

import static org.junit.jupiter.api.Assertions.assertNotNull;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;

/**
 * Replaces Member 2's standalone Member2BackendApplicationTests.contextLoads: the merged module's beans must
 * start inside the shared application context (BackendApplication), not as a separate application.
 */
@SpringBootTest(classes = edu.findback.BackendApplication.class)
class Member2ModuleContextTest {

    @Autowired EvidenceVersionController evidenceController;
    @Autowired EvidenceVersionService evidenceService;
    @Autowired DoveController doveController;
    @Autowired EvidenceVersionRepository versions;
    @Autowired ClaimantItemLimitRepository limits;
    @Autowired ClaimantItemRequestRepository requests;

    @Test
    void contextLoads() {
        assertNotNull(evidenceController);
        assertNotNull(evidenceService);
        assertNotNull(doveController);
        assertNotNull(versions);
        assertNotNull(limits);
        assertNotNull(requests);
    }
}
