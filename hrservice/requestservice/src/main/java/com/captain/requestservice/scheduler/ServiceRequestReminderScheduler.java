package com.captain.requestservice.scheduler;

import com.captain.requestservice.entity.ServiceRequest;
import com.captain.requestservice.entity.User;
import com.captain.requestservice.enums.RequestStatus;
import com.captain.requestservice.enums.Role;
import com.captain.requestservice.repository.ServiceRequestRepository;
import com.captain.requestservice.repository.UserRepository;
import com.captain.requestservice.service.WebPushService;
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

    // Runs every 5 minutes (as modified by user)
    @Scheduled(cron = "0 */5 * * * *")
    @org.springframework.transaction.annotation.Transactional
    public void sendReminders() {
        log.info("Starting Service Request Reminder Scheduler...");
        List<RequestStatus> targetStatuses = Arrays.asList(
                RequestStatus.PENDING_DEPARTMENT_APPROVAL,
                RequestStatus.PENDING_ADMIN_APPROVAL,
                RequestStatus.PENDING_SUPER_ADMIN_APPROVAL,
                RequestStatus.APPROVED,
                RequestStatus.USER_COMPLETED_WAITING_REQUESTER_APPROVAL,
                RequestStatus.REOPENED,
                RequestStatus.CLOSED);

        List<ServiceRequest> requests = serviceRequestRepository.findByStatusIn(targetStatuses);
        log.info("Found {} requests in target statuses", requests.size());

        for (ServiceRequest request : requests) {
            try {
                String title = "Action Required: " + request.getTitle();
                String body = "A service request is waiting for your action. Please review it.";
                String actionUrl = "/dashboard";

                log.info("Processing request ID: {}, Status: {}", request.getId(), request.getStatus());

                switch (request.getStatus()) {
                    case PENDING_DEPARTMENT_APPROVAL:
                        if (request.getRequester() != null && request.getRequester().getDepartment() != null) {
                            List<User> managers = userRepository.findByRoleAndDepartmentId(Role.DEPARTMENT_MANAGER,
                                    request.getRequester().getDepartment().getId());
                            actionUrl = actionUrl + "/approval-screen";
                            log.info("Found {} managers for department {}", managers.size(), request.getRequester().getDepartment().getId());
                            for (User manager : managers) {
                                log.info("Sending push to manager ID: {}", manager.getId());
                                webPushService.sendPush(manager.getId(), title, body, actionUrl);
                            }
                        } else {
                            log.warn("Request {} has no requester or requester has no department", request.getId());
                        }
                        break;
                    case PENDING_ADMIN_APPROVAL:
                        List<User> admins = userRepository.findByRole(Role.ADMINISTRATOR);
                        actionUrl = actionUrl + "/approval-screen";
                        log.info("Found {} admins", admins.size());
                        for (User admin : admins) {
                            log.info("Sending push to admin ID: {}", admin.getId());
                            webPushService.sendPush(admin.getId(), title, body, actionUrl);
                        }
                        break;
                    case PENDING_SUPER_ADMIN_APPROVAL:
                        List<User> superAdmins = userRepository.findByRole(Role.SUPER_ADMIN);
                        actionUrl = actionUrl + "/approval-screen";
                        log.info("Found {} superAdmins", superAdmins.size());
                        for (User superAdmin : superAdmins) {
                            log.info("Sending push to superAdmin ID: {}", superAdmin.getId());
                            webPushService.sendPush(superAdmin.getId(), title, body, actionUrl);
                        }
                        break;
                    case APPROVED:
                        // If APPROVED and assignee didn't start the project (didn't update the status
                        // to IN_PROGRESS), send remainder to assignee
                        actionUrl = actionUrl + "/tasks/my-tasks";
                        if (request.getAssignee() != null) {
                            log.info("Sending push to assignee ID: {}", request.getAssignee().getId());
                            body = "Your assigned request is APPROVED. Please start the project and update the status to IN_PROGRESS.";
                            webPushService.sendPush(request.getAssignee().getId(), title, body, actionUrl);
                        } else {
                            log.info("Request {} is APPROVED but has no assignee", request.getId());
                        }
                        break;
                    case USER_COMPLETED_WAITING_REQUESTER_APPROVAL:
                        actionUrl = actionUrl + "/requests/my-requests";
                        if (request.getRequester() != null) {
                            log.info("Sending requester approval push to requester ID: {}", request.getRequester().getId());
                            body = "Your request was marked complete. Please close or reopen it.";
                            webPushService.sendPush(request.getRequester().getId(), "Requester Approval Needed: " + request.getTitle(), body, actionUrl);
                        } else {
                            log.info("Request {} is waiting requester approval but has no requester", request.getId());
                        }
                        break;
                    case REOPENED:
                        actionUrl = actionUrl + "/tasks/my-tasks";
                        if (request.getAssignee() != null) {
                            log.info("Sending reopened reminder to assignee ID: {}", request.getAssignee().getId());
                            body = "This request was reopened by the requester. Please continue the work.";
                            webPushService.sendPush(request.getAssignee().getId(), "Request Reopened: " + request.getTitle(), body, actionUrl);
                        } else {
                            log.info("Request {} is REOPENED but has no assignee", request.getId());
                        }
                        break;
                    case CLOSED:
                        actionUrl = actionUrl + "/tasks/my-tasks";
                        if (request.getAssignee() != null) {
                            log.info("Sending closed notice to assignee ID: {}", request.getAssignee().getId());
                            body = "This request was accepted and closed by the requester.";
                            webPushService.sendPush(request.getAssignee().getId(), "Request Closed: " + request.getTitle(), body, actionUrl);
                        } else {
                            log.info("Request {} is CLOSED but has no assignee", request.getId());
                        }
                        break;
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
