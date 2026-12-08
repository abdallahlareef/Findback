package edu.findback.evidence;

import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Member 2's stateless DOVE serial-suffix comparison, carried over from the standalone backend.
 * It lives under {@code /api/evidence/staff/**}, so SecurityConfig already limits it to ADMIN, and it
 * needs a session and CSRF token like every other write. It compares only the two values in the request:
 * it reads no stored evidence, saves nothing and changes no claim.
 */
@RestController
@RequestMapping("/api/evidence/staff/dove")
public class DoveCompareController {

    public record CompareRequest(String ownerSuffix, String finderSuffix) {}

    public record CompareResponse(String outcome) {}

    @PostMapping("/compare")
    public CompareResponse compare(@RequestBody(required = false) CompareRequest request) {
        if (request == null) return new CompareResponse(SerialComparison.Outcome.UNKNOWN.name());
        return new CompareResponse(SerialComparison.compare(request.ownerSuffix(), request.finderSuffix()).name());
    }
}
