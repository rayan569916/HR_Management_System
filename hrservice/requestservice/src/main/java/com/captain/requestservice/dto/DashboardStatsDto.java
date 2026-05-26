package com.captain.requestservice.dto;

public class DashboardStatsDto {
    private long totalRequests;
    private long totalInprogressBasedDepartment;
    private long totalRequestByMe;
    private long totalAssignedToMe;
    private long totalApprovedRequestByMe;
    private long totalApprovedAssignedToMe;
    private long totalInprogressAssignedToMe;
    private long totalInprogressRequestByMe;
    private long totalCompletedAssignedToMe;
    private long totalCompletedRequestToMe;
    private long totalUserCompletedWaitingRequesterApprovalRequestByMe;
    private long totalUserCompletedWaitingRequesterApprovalAssignedToMe;

    public DashboardStatsDto() {
    }

    public long getTotalRequests() {
        return totalRequests;
    }

    public void setTotalRequests(long totalRequests) {
        this.totalRequests = totalRequests;
    }

    public long getTotalInprogressBasedDepartment() {
        return totalInprogressBasedDepartment;
    }

    public void setTotalInprogressBasedDepartment(long totalInprogressBasedDepartment) {
        this.totalInprogressBasedDepartment = totalInprogressBasedDepartment;
    }

    public long getTotalRequestByMe() {
        return totalRequestByMe;
    }

    public void setTotalRequestByMe(long totalRequestByMe) {
        this.totalRequestByMe = totalRequestByMe;
    }

    public long getTotalAssignedToMe() {
        return totalAssignedToMe;
    }

    public void setTotalAssignedToMe(long totalAssignedToMe) {
        this.totalAssignedToMe = totalAssignedToMe;
    }

    public long getTotalApprovedRequestByMe() {
        return totalApprovedRequestByMe;
    }

    public void setTotalApprovedRequestByMe(long totalApprovedRequestByMe) {
        this.totalApprovedRequestByMe = totalApprovedRequestByMe;
    }

    public long getTotalApprovedAssignedToMe() {
        return totalApprovedAssignedToMe;
    }

    public void setTotalApprovedAssignedToMe(long totalApprovedAssignedToMe) {
        this.totalApprovedAssignedToMe = totalApprovedAssignedToMe;
    }

    public long getTotalInprogressAssignedToMe() {
        return totalInprogressAssignedToMe;
    }

    public void setTotalInprogressAssignedToMe(long totalInprogressAssignedToMe) {
        this.totalInprogressAssignedToMe = totalInprogressAssignedToMe;
    }

    public long getTotalInprogressRequestByMe() {
        return totalInprogressRequestByMe;
    }

    public void setTotalInprogressRequestByMe(long totalInprogressRequestByMe) {
        this.totalInprogressRequestByMe = totalInprogressRequestByMe;
    }

    public long getTotalCompletedAssignedToMe() {
        return totalCompletedAssignedToMe;
    }

    public void setTotalCompletedAssignedToMe(long totalCompletedAssignedToMe) {
        this.totalCompletedAssignedToMe = totalCompletedAssignedToMe;
    }

    public long getTotalCompletedRequestToMe() {
        return totalCompletedRequestToMe;
    }

    public void setTotalCompletedRequestToMe(long totalCompletedRequestToMe) {
        this.totalCompletedRequestToMe = totalCompletedRequestToMe;
    }

    public long getTotalUserCompletedWaitingRequesterApprovalRequestByMe() {
        return totalUserCompletedWaitingRequesterApprovalRequestByMe;
    }

    public void setTotalUserCompletedWaitingRequesterApprovalRequestByMe(long totalUserCompletedWaitingRequesterApprovalRequestByMe) {
        this.totalUserCompletedWaitingRequesterApprovalRequestByMe = totalUserCompletedWaitingRequesterApprovalRequestByMe;
    }

    public long getTotalUserCompletedWaitingRequesterApprovalAssignedToMe() {
        return totalUserCompletedWaitingRequesterApprovalAssignedToMe;
    }

    public void setTotalUserCompletedWaitingRequesterApprovalAssignedToMe(long totalUserCompletedWaitingRequesterApprovalAssignedToMe) {
        this.totalUserCompletedWaitingRequesterApprovalAssignedToMe = totalUserCompletedWaitingRequesterApprovalAssignedToMe;
    }
}
