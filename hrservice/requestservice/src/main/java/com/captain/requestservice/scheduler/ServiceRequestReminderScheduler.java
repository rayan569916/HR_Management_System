package com.captain.requestservice.scheduler;

import com.captain.requestservice.entity.ServiceRequest;
import com.captain.requestservice.entity.User;
import com.captain.requestservice.enums.RequestStatus;
import com.captain.requestservice.enums.Role;
import com.captain.requestservice.repository.ServiceRequestRepository;
import com.captain.requestservice.repository.UserRepository;
import com.captain.requestservice.service.WebPushService;
import com.captain.requestservice.service.ServiceRequestService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.util.Arrays;
import java.util.List;

@Component
@RequiredArgsConstructor
@Slf4j
public class ServiceRequestReminderScheduler {

    private final ServiceRequestRepository serviceRequestRepository;
    private final UserRepository userRepository;
    private final WebPushService webPushService;
    private final ServiceRequestService serviceRequestService;

    // Runs every 5 minutes (as modified by user)
    @Scheduled(cron = "0 */5 * * * *")
    @org.springframework.transaction.annotation.Transactional
    public void sendReminders() {
        log.info("Starting Service Request Reminder Scheduler...");
        List<RequestStatus> targetStatuses = Arrays.asList(
                RequestStatus.APPROVED,
                RequestStatus.USER_COMPLETED_WAITING_REQUESTER_APPROVAL,
                RequestStatus.REOPENED,
                RequestStatus.CLOSED);

        List<ServiceRequest> requests = serviceRequestRepository.findByStatusIn(targetStatuses);
        log.info("Found {} requests in target statuses", requests.size());

        for (ServiceRequest request : requests) {
            try {
                String title = request.getRequester().getFullName() + " - " + request.getTitle();
                String body = request.getAssignee().getFullName() + " has Completed the Task, APPROVE or REJECT";
                String actionUrl = "/dashboard";

                log.info("Processing request ID: {}, Status: {}", request.getId(), request.getStatus());

                switch (request.getStatus()) {
                    // case APPROVED:
                    //     // 1. Send reminder to assignee
                    //     if (request.getAssignee() != null) {
                    //         log.info("Sending push to assignee ID: {}", request.getAssignee().getId());
                    //         webPushService.sendPush(request.getAssignee().getId(), title, body, actionUrl + "/tasks/my-tasks");
                    //     } else {
                    //         log.info("Request {} is APPROVED but has no assignee", request.getId());
                    //     }

                        // 2. Send reminder to reviewers who are authorized to reject it
                        // try {
                        //     List<User> potentialReviewers = userRepository.findAll();
                        //     for (User reviewer : potentialReviewers) {
                        //         if (serviceRequestService.isRejectableBy(request, reviewer)) {
                        //             log.info("Sending reviewer approval reminder to user ID: {}", reviewer.getId());
                        //             String reviewerBody = "A task created by " + (request.getRequester() != null ? request.getRequester().getFullName() : "a user") + " is available for review/rejection.";
                        //             webPushService.sendPush(reviewer.getId(), "Action Required: " + request.getTitle(), reviewerBody, actionUrl + "/approval-screen");
                        //         }
                        //     }
                        // } catch (Exception ex) {
                        //     log.error("Failed to send reviewer reminders for request ID: " + request.getId(), ex);
                        // }
                        // break;
                    case USER_COMPLETED_WAITING_REQUESTER_APPROVAL:
                        if (request.getRequester() != null) {
                            log.info("Sending requester approval push to requester ID: {}", request.getRequester().getId());
                            webPushService.sendPush(request.getRequester().getId(), title, body, actionUrl + "/requests/my-requests");
                        } else {
                            log.info("Request {} is waiting requester approval but has no requester", request.getId());
                        }
                        break;
                    // case REOPENED:
                    //     if (request.getAssignee() != null) {
                    //         log.info("Sending reopened reminder to assignee ID: {}", request.getAssignee().getId());
                    //         webPushService.sendPush(request.getAssignee().getId(), title, body, actionUrl + "/tasks/my-tasks");
                    //     } else {
                    //         log.info("Request {} is REOPENED but has no assignee", request.getId());
                    //     }
                    //     break;
                    // case CLOSED:
                    //     if (request.getAssignee() != null) {
                    //         log.info("Sending closed notice to assignee ID: {}", request.getAssignee().getId());
                    //         webPushService.sendPush(request.getAssignee().getId(), title, body, actionUrl + "/tasks/my-tasks");
                    //     } else {
                    //         log.info("Request {} is CLOSED but has no assignee", request.getId());
                    //     }
                    //     break;
                    default:
                        break;
                }
            } catch (Exception e) {
                log.error("Failed to send reminder for request ID: " + request.getId(), e);
            }
        }
        log.info("Finished Service Request Reminder Scheduler.");
    }
}
