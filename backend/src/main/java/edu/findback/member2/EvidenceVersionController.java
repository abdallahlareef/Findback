package edu.findback.member2;

import edu.findback.evidence.EvidenceAccess;
import edu.findback.evidence.EvidenceData;
import edu.findback.user.Role;
import edu.findback.user.User;

import java.time.Instant;
import java.util.List;
import java.util.Map;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

/**
 * Member 2's standalone evidence API, merged into the main backend with the same routes
 * ({@code /api/member2/evidence/...}). It sits behind the app's login and CSRF like every other route.
 *
 * Differences from the standalone controller:
 * <ul>
 *   <li>The claimant id is the signed-in user, taken from the session. A {@code claimantId} in the request
 *       body is accepted for compatibility but ignored, so nobody can act as someone else.</li>
 *   <li>Only staff may record {@code STAFF_CORRECTION} evidence.</li>
 *   <li>Evidence fields use the same validation as the main evidence API (4-character serial, length limits).</li>
 *   <li>Errors are JSON ({@code {"message": ...}}) so the frontend's shared client can show them.</li>
 * </ul>
 * This is a separate demo store with its own tables; it does not feed DOVE or claim decisions.
 */
@RestController
@RequestMapping("/api/member2/evidence")
public class EvidenceVersionController {

    public record VersionRequest(
        String reportId,
        String claimantId,
        String foundItemId,
        String provenance,
        String serialSuffix,
        String privateMark,
        String accessoryDescription,
        String reason
    ) {}

    public record SupplementRequest(
        String claimantId,
        String foundItemId,
        String requestId
    ) {}

    public record VersionResponse(
        Long id,
        String reportId,
        int versionNumber,
        String provenance,
        Instant createdAt
    ) {}

    private final EvidenceVersionService service;
    private final EvidenceAccess access;

    public EvidenceVersionController(EvidenceVersionService service, EvidenceAccess access) {
        this.service = service;
        this.access = access;
    }

    @PostMapping("/baseline")
    public VersionResponse saveBaseline(@RequestBody VersionRequest request) {
        if (request == null) {
            throw new IllegalArgumentException("Request body is required.");
        }

        User actor = access.current();
        EvidenceVersionEntity.Provenance provenance = parseProvenance(request.provenance());
        requireStaffForStaffCorrection(provenance, actor);
        EvidenceData clean = new EvidenceData(
            request.serialSuffix(), request.privateMark(), request.accessoryDescription());

        EvidenceVersionEntity evidence = new EvidenceVersionEntity(
            requireText(request.reportId(), "reportId"),
            1,
            provenance,
            clean.serialSuffix(),
            clean.privateMark(),
            clean.accessoryDescription(),
            null
        );
        evidence.setClaimantId(String.valueOf(actor.getId()));
        evidence.setFoundItemId(requireText(request.foundItemId(), "foundItemId"));

        return response(service.saveBaseline(evidence));
    }

    @PostMapping("/{reportId}/supplement-requests")
    public VersionResponse requestSupplement(
        @PathVariable String reportId,
        @RequestBody SupplementRequest request
    ) {
        if (request == null) {
            throw new IllegalArgumentException("Request body is required.");
        }

        User actor = access.current();
        String requestId = requireText(request.requestId(), "requestId");

        EvidenceVersionEntity latest = service.requestSupplement(
            reportId,
            String.valueOf(actor.getId()),
            requireText(request.foundItemId(), "foundItemId"),
            requestId
        );

        return response(latest);
    }

    @PostMapping("/{reportId}/corrections")
    public VersionResponse addCorrection(
        @PathVariable String reportId,
        @RequestBody VersionRequest request
    ) {
        if (request == null) {
            throw new IllegalArgumentException("Request body is required.");
        }

        User actor = access.current();
        EvidenceData clean = new EvidenceData(
            request.serialSuffix(), request.privateMark(), request.accessoryDescription());

        EvidenceVersionEntity correction = new EvidenceVersionEntity(
            reportId,
            0,
            EvidenceVersionEntity.Provenance.CLAIMANT,
            clean.serialSuffix(),
            clean.privateMark(),
            clean.accessoryDescription(),
            requireText(request.reason(), "reason")
        );

        return response(service.appendCorrection(
            reportId,
            String.valueOf(actor.getId()),
            correction,
            request.reason()
        ));
    }

    @GetMapping("/{reportId}/versions")
    public List<VersionResponse> listVersions(@PathVariable String reportId) {
        User actor = access.current();
        return service.getVersions(reportId, String.valueOf(actor.getId()))
            .stream()
            .map(this::response)
            .toList();
    }

    @ExceptionHandler(IllegalArgumentException.class)
    public ResponseEntity<Map<String, String>> invalidRequest(IllegalArgumentException exception) {
        return ResponseEntity.badRequest().body(Map.of("message", String.valueOf(exception.getMessage())));
    }

    @ExceptionHandler(IllegalStateException.class)
    public ResponseEntity<Map<String, String>> conflict(IllegalStateException exception) {
        return ResponseEntity.status(HttpStatus.CONFLICT)
            .body(Map.of("message", String.valueOf(exception.getMessage())));
    }

    private String requireText(String value, String fieldName) {
        if (value == null || value.isBlank()) {
            throw new IllegalArgumentException(fieldName + " is required.");
        }
        return value.trim();
    }

    private EvidenceVersionEntity.Provenance parseProvenance(String value) {
        if (value == null || value.isBlank()) {
            throw new IllegalArgumentException("Provenance is required.");
        }

        try {
            return EvidenceVersionEntity.Provenance.valueOf(
                value.trim().toUpperCase()
            );
        } catch (IllegalArgumentException exception) {
            throw new IllegalArgumentException(
                "Provenance must be CLAIMANT, FINDER or STAFF_CORRECTION."
            );
        }
    }

    private void requireStaffForStaffCorrection(EvidenceVersionEntity.Provenance provenance, User actor) {
        if (provenance == EvidenceVersionEntity.Provenance.STAFF_CORRECTION && actor.getRole() != Role.ADMIN) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Only staff can record staff corrections.");
        }
    }

    private VersionResponse response(EvidenceVersionEntity entity) {
        return new VersionResponse(
            entity.getId(),
            entity.getReportId(),
            entity.getVersionNumber(),
            entity.getProvenance().name(),
            entity.getCreatedAt()
        );
    }
}
