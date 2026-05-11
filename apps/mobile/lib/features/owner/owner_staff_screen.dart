/// OwnerStaffScreen — Multi-branch staff overview with performance metrics.
library;
import 'package:flutter/material.dart';

class OwnerStaffScreen extends StatelessWidget {
  const OwnerStaffScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);

    final branches = [
      _BranchStaff(branch: 'Gulshan Branch', staff: [
        _StaffMember(name: 'Ahmed Khan', role: 'Manager', status: 'active'),
        _StaffMember(name: 'Fatima Ali', role: 'Cashier', status: 'active'),
        _StaffMember(name: 'Bilal Raza', role: 'Kitchen Lead', status: 'active'),
      ]),
      _BranchStaff(branch: 'Clifton Branch', staff: [
        _StaffMember(name: 'Sana Mir', role: 'Manager', status: 'active'),
        _StaffMember(name: 'Usman Tariq', role: 'Waiter', status: 'off'),
        _StaffMember(name: 'Kamran Shah', role: 'Rider', status: 'active'),
      ]),
    ];

    return Scaffold(
      appBar: AppBar(title: const Text('Staff Performance')),
      body: ListView.builder(
        padding: const EdgeInsets.symmetric(vertical: 8),
        itemCount: branches.length,
        itemBuilder: (context, index) {
          final branch = branches[index];
          return Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Padding(
                padding: const EdgeInsets.fromLTRB(16, 12, 16, 4),
                child: Text(branch.branch, style: theme.textTheme.titleSmall?.copyWith(fontWeight: FontWeight.w700, color: theme.colorScheme.primary)),
              ),
              ...branch.staff.map((member) => Card(
                margin: const EdgeInsets.symmetric(horizontal: 12, vertical: 4),
                child: ListTile(
                  leading: CircleAvatar(
                    backgroundColor: _statusColor(member.status).withOpacity(0.12),
                    child: Icon(Icons.person, color: _statusColor(member.status)),
                  ),
                  title: Text(member.name, style: theme.textTheme.bodyMedium?.copyWith(fontWeight: FontWeight.w700)),
                  subtitle: Text(member.role),
                  trailing: Container(
                    padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                    decoration: BoxDecoration(
                      color: _statusColor(member.status).withOpacity(0.12),
                      borderRadius: BorderRadius.circular(20),
                    ),
                    child: Text(
                      member.status.toUpperCase(),
                      style: TextStyle(color: _statusColor(member.status), fontSize: 11, fontWeight: FontWeight.w700),
                    ),
                  ),
                ),
              )),
            ],
          );
        },
      ),
    );
  }

  Color _statusColor(String status) {
    switch (status) {
      case 'active': return const Color(0xFF22C55E);
      case 'off': return const Color(0xFF6C757D);
      default: return Colors.grey;
    }
  }
}

class _StaffMember {
  final String name;
  final String role;
  final String status;
  _StaffMember({required this.name, required this.role, required this.status});
}

class _BranchStaff {
  final String branch;
  final List<_StaffMember> staff;
  _BranchStaff({required this.branch, required this.staff});
}
