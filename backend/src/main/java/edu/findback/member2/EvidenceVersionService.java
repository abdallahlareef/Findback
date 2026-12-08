package edu.findback.member2;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.UUID;

/**
 * Member 2's standalone evidence-version service, merged into the main backend.
 *
 * The version, submission-limit and request-id logic is his. Two things differ from the standalone copy:
 * every read and write now takes the signed-in user's id and refuses reports that user does not own
 * (the standalone service trusted whatever ids the caller sent), and the controller derives that id from
 * the session. This store is a separate demo store (its own tables); the evidence that feeds DOVE and claim
 * decisions is kept by {@code edu.findback.evidence.EvidenceService}.
 */
@Service
public class EvidenceVersionService {

    private final EvidenceVersionRepository versionRepository;
    private final ClaimantItemLimitRepository limitRepository;
    private final ClaimantItemRequestRepository requestRepository;

    public EvidenceVersionService(
        EvidenceVersionRepository versionRepository,
        ClaimantItemLimitRepository limitRepository,
        ClaimantItemRequestRepository requestRepository
    ) {
        this.versionRepository = versionRepository;
        this.limitRepository = limitRepository;
        this.requestRepository = requestRepository;
    }

    /** The evidence must already carry the signed-in user's id as its claimantId. */
    @Transactional
    public EvidenceVersionEntity saveBaseline(EvidenceVersionEntity evidence) {
        if (evidence == null) {
            throw new IllegalArgumentException("Evidence is required.");
        }

        String reportId = requireText(evidence.getReportId(), "reportId");

        if (versionRepository.existsByReportId(reportId)) {
            throw new IllegalStateException("A baseline already exists for this report.");
        }

        String claimantId = requireText(evidence.getClaimantId(), "claimantId");
        String foundItemId = requireText(evidence.getFoundItemId(), "foundItemId");

        ClaimantItemLimitEntity limit = limitRepository
            .findByClaimantIdAndFoundItemId(claimantId, foundItemId)
            .orElseGet(() -> new ClaimantItemLimitEntity(claimantId, foundItemId));

        limit.recordSubmission();
        limitRepository.save(limit);

        evidence.setVersionNumber(1);
        return versionRepository.save(evidence);
    }

    @Transactional
    public EvidenceVersionEntity requestSupplement(
        String reportId,
        String claimantId,
        String foundItemId,
        String requestId
    ) {
        String safeReportId = requireText(reportId, "reportId");
        String safeClaimantId = requireText(claimantId, "claimantId");
        String safeFoundItemId = requireText(foundItemId, "foundItemId");
        String safeRequestId = requestId == null || requestId.isBlank()
            ? UUID.randomUUID().toString()
            : requireText(requestId, "requestId");

        // The report must belong to the caller and to this item; anything else looks like "not found".
        EvidenceVersionEntity latest = ownedLatest(safeReportId, safeClaimantId);
        if (!safeFoundItemId.equals(latest.getFoundItemId())) {
            throw notFound();
        }

        if (requestRepository
            .findByClaimantIdAndFoundItemIdAndRequestId(
                safeClaimantId,
                safeFoundItemId,
                safeRequestId
            )
            .isPresent()) {
            throw new IllegalStateException("This supplement request was already used.");
        }

        ClaimantItemLimitEntity limit = limitRepository
            .findByClaimantIdAndFoundItemId(safeClaimantId, safeFoundItemId)
            .orElseThrow(() -> new IllegalStateException(
                "Submit the initial evidence before requesting a supplement."
            ));

        limit.requestSupplement(safeRequestId);
        limitRepository.save(limit);

        requestRepository.save(new ClaimantItemRequestEntity(
            safeClaimantId,
            safeFoundItemId,
            safeRequestId
        ));

        return latest;
    }

    @Transactional
    public EvidenceVersionEntity appendCorrection(
        String reportId,
        String claimantId,
        EvidenceVersionEntity correction,
        String reason
    ) {
        String safeReportId = requireText(reportId, "reportId");
        String safeClaimantId = requireText(claimantId, "claimantId");

        if (correction == null) {
            throw new IllegalArgumentException("Correction evidence is required.");
        }

        String safeReason = requireText(reason, "reason");
        EvidenceVersionEntity latest = ownedLatest(safeReportId, safeClaimantId);

        String foundItemId = requireText(latest.getFoundItemId(), "foundItemId");

        ClaimantItemLimitEntity limit = limitRepository
            .findByClaimantIdAndFoundItemId(safeClaimantId, foundItemId)
            .orElseThrow(() -> new IllegalStateException("Submission limit record was not found."));

        if (!limit.isSupplementPending()) {
            throw new IllegalStateException("Request a supplement before submitting one.");
        }

        correction.setReportId(safeReportId);
        correction.setClaimantId(safeClaimantId);
        correction.setFoundItemId(foundItemId);
        correction.setVersionNumber(latest.getVersionNumber() + 1);
        correction.setCorrectionReason(safeReason);
        correction.setProvenance(EvidenceVersionEntity.Provenance.CLAIMANT);

        limit.recordSubmission();
        limitRepository.save(limit);

        return versionRepository.save(correction);
    }

    @Transactional(readOnly = true)
    public List<EvidenceVersionEntity> getVersions(String reportId, String claimantId) {
        String safeReportId = requireText(reportId, "reportId");
        ownedLatest(safeReportId, requireText(claimantId, "claimantId"));
        return versionRepository.findByReportIdOrderByVersionNumberAsc(safeReportId);
    }

    /** Latest version of a report, only if the caller owns it. Unknown and foreign reports look identical. */
    private EvidenceVersionEntity ownedLatest(String reportId, String claimantId) {
        EvidenceVersionEntity latest = versionRepository
            .findFirstByReportIdOrderByVersionNumberDesc(reportId)
            .orElseThrow(this::notFound);
        if (!claimantId.equals(latest.getClaimantId())) {
            throw notFound();
        }
        return latest;
    }

    private ResponseStatusException notFound() {
        return new ResponseStatusException(HttpStatus.NOT_FOUND, "Evidence report was not found.");
    }

    private String requireText(String value, String fieldName) {
        if (value == null || value.isBlank()) {
            throw new IllegalArgumentException(fieldName + " is required.");
        }
        return value.trim();
    }
}
