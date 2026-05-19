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
                RequestStatus.APPROVED);

        List<ServiceRequest> requests = serviceRequestRepository.findByStatusIn(targetStatuses);

        for (ServiceRequest request : requests) {
            try {
                String title = "Action Required: " + request.getTitle();
                String body = "A service request is waiting for your action. Please review it.";
                String actionUrl = "/manager/requests";

                switch (request.getStatus()) {
                    case PENDING_DEPARTMENT_APPROVAL:
                        if (request.getDepartment() != null) {
                            List<User> managers = userRepository.findByRoleAndDepartmentId(Role.DEPARTMENT_MANAGER,
                                    request.getDepartment().getId());
                            for (User manager : managers) {
                                webPushService.sendPush(manager.getId(), title, body, actionUrl);
                            }
                        }
                        break;
                    case PENDING_ADMIN_APPROVAL:
                        List<User> admins = userRepository.findByRole(Role.ADMINISTRATOR);
                        for (User admin : admins) {
                            webPushService.sendPush(admin.getId(), title, body, actionUrl);
                        }
                        break;
                    case PENDING_SUPER_ADMIN_APPROVAL:
                        List<User> superAdmins = userRepository.findByRole(Role.SUPER_ADMIN);
                        for (User superAdmin : superAdmins) {
                            webPushService.sendPush(superAdmin.getId(), title, body, actionUrl);
                        }
                        break;
                    case APPROVED:
                        // If APPROVED and assignee didn't start the project (didn't update the status
                        // to IN_PROGRESS), send remainder to assignee
                        if (request.getAssignee() != null) {
                            body = "Your assigned request is APPROVED. Please start the project and update the status to IN_PROGRESS.";
                            webPushService.sendPush(request.getAssignee().getId(), title, body, "/employee/requests");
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
