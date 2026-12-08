package edu.findback.member2;

import edu.findback.evidence.SerialComparison;

import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Member 2's standalone DOVE compare endpoint, kept at its original route
 * ({@code POST /api/member2/dove/compare}) and now behind the app's login and CSRF.
 * It compares only the two values in the request, reads no stored evidence and changes nothing, so any
 * signed-in user may call it. The same rule is shared with the main evidence API through
 * {@link SerialComparison}; staff also have {@code /api/evidence/staff/dove/compare}.
 */
@RestController
@RequestMapping("/api/member2/dove")
public class DoveController {

    public record CompareRequest(String ownerSuffix, String finderSuffix) {
    }

    public record CompareResponse(String outcome) {
    }

    @PostMapping("/compare")
    public CompareResponse compare(
            @RequestBody(required = false) CompareRequest request) {

        if (request == null) {
            return new CompareResponse("UNKNOWN");
        }

        return new CompareResponse(
            SerialComparison.compare(request.ownerSuffix(), request.finderSuffix()).name());
    }
}
