# Task: Expense Submission System

## Meta Information

- **Task ID**: `TASK-005`
- **Title**: Expense Submission System
- **Status**: `Not Started`
- **Priority**: `P0`
- **Created**: 2025-11-07
- **Updated**: 2025-11-07
- **Estimated Effort**: 8-10 hours

## Related Documents

- **PRD**: `/docs/product/prd-main.md` (FR6, FR7)
- **Dependencies**: TASK-004 (Policy Management), TASK-003 (Expense Categories)

## Description

Implement the complete expense submission system where users can submit expenses with date, amount, category, and description. The system should automatically apply policy rules, auto-reject expenses over limits, and route expenses for either auto-approval or manual review based on policy configuration.

## Acceptance Criteria

- [ ] Users can submit expenses with date, amount, category, description
- [ ] System automatically applies relevant policy rules
- [ ] Expenses over policy limits are auto-rejected
- [ ] Expenses under limits are auto-approved or sent for review
- [ ] Expense submission UI with category selection
- [ ] Policy application happens transparently
- [ ] Users can see expense status and history
- [ ] Database schema for expenses with status tracking
- [ ] Manual testing of expense submission and policy application

## TODOs

- [ ] Update Prisma schema for expenses
- [ ] Create database migration
- [ ] Implement policy resolution engine
- [ ] Create tRPC procedures for expense submission
- [ ] Build expense submission form UI
- [ ] Implement policy application logic
- [ ] Add expense status tracking
- [ ] Create expense history view
- [ ] Test policy application scenarios
- [ ] Test complete expense submission flow

## Progress Updates

### 2025-11-07 - Initial planning
**Status**: Not Started
**Progress**: Task requirements defined
**Blockers**: None
**Next Steps**: Start after TASK-004 is complete

## Completion Checklist

- [ ] All acceptance criteria met
- [ ] Database migration created and tested
- [ ] Policy resolution engine working
- [ ] Backend API procedures working
- [ ] UI components functional
- [ ] Manual testing completed
- [ ] Policy application verified