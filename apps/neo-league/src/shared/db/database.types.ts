export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type Database = {
  public: {
    Tables: {
      nl_audit_log: {
        Row: {
          action: string;
          actor_id: string | null;
          after: Json | null;
          at: string;
          before: Json | null;
          id: number;
          reason: string | null;
          target_id: string | null;
          target_table: string | null;
        };
        Insert: {
          action: string;
          actor_id?: string | null;
          after?: Json | null;
          at?: string;
          before?: Json | null;
          id?: never;
          reason?: string | null;
          target_id?: string | null;
          target_table?: string | null;
        };
        Update: {
          action?: string;
          actor_id?: string | null;
          after?: Json | null;
          at?: string;
          before?: Json | null;
          id?: never;
          reason?: string | null;
          target_id?: string | null;
          target_table?: string | null;
        };
        Relationships: [];
      };
      nl_board_events: {
        Row: {
          at: string;
          checkpoint_key:
            | Database['public']['Enums']['nl_checkpoint_key']
            | null;
          id: number;
          kind: string;
          team_name: string;
        };
        Insert: {
          at?: string;
          checkpoint_key?:
            | Database['public']['Enums']['nl_checkpoint_key']
            | null;
          id?: never;
          kind: string;
          team_name: string;
        };
        Update: {
          at?: string;
          checkpoint_key?:
            | Database['public']['Enums']['nl_checkpoint_key']
            | null;
          id?: never;
          kind?: string;
          team_name?: string;
        };
        Relationships: [];
      };
      nl_board_ranks: {
        Row: {
          changed_at: string;
          first_seen_at: string;
          prev_rank: number | null;
          rank: number;
          team_id: string;
        };
        Insert: {
          changed_at?: string;
          first_seen_at?: string;
          prev_rank?: number | null;
          rank: number;
          team_id: string;
        };
        Update: {
          changed_at?: string;
          first_seen_at?: string;
          prev_rank?: number | null;
          rank?: number;
          team_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'nl_board_ranks_team_id_fkey';
            columns: ['team_id'];
            isOneToOne: true;
            referencedRelation: 'nl_teams';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'nl_board_ranks_team_id_fkey';
            columns: ['team_id'];
            isOneToOne: true;
            referencedRelation: 'nl_v_checkpoint_results';
            referencedColumns: ['team_id'];
          },
          {
            foreignKeyName: 'nl_board_ranks_team_id_fkey';
            columns: ['team_id'];
            isOneToOne: true;
            referencedRelation: 'nl_v_leaderboard';
            referencedColumns: ['team_id'];
          },
        ];
      };
      nl_board_snapshots: {
        Row: {
          id: number;
          kind: string;
          rows: Json;
          taken_at: string;
        };
        Insert: {
          id?: never;
          kind: string;
          rows: Json;
          taken_at?: string;
        };
        Update: {
          id?: never;
          kind?: string;
          rows?: Json;
          taken_at?: string;
        };
        Relationships: [];
      };
      nl_checkin_codes: {
        Row: {
          code: string;
          created_at: string;
          user_id: string;
        };
        Insert: {
          code: string;
          created_at?: string;
          user_id: string;
        };
        Update: {
          code?: string;
          created_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'nl_checkin_codes_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: true;
            referencedRelation: 'nl_profiles';
            referencedColumns: ['user_id'];
          },
        ];
      };
      nl_checkins: {
        Row: {
          checked_in_at: string;
          checked_in_by: string;
          id: string;
          team_id: string;
          undo_reason: string | null;
          undone_at: string | null;
          undone_by: string | null;
          user_id: string;
        };
        Insert: {
          checked_in_at?: string;
          checked_in_by: string;
          id?: string;
          team_id: string;
          undo_reason?: string | null;
          undone_at?: string | null;
          undone_by?: string | null;
          user_id: string;
        };
        Update: {
          checked_in_at?: string;
          checked_in_by?: string;
          id?: string;
          team_id?: string;
          undo_reason?: string | null;
          undone_at?: string | null;
          undone_by?: string | null;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'nl_checkins_team_id_fkey';
            columns: ['team_id'];
            isOneToOne: false;
            referencedRelation: 'nl_teams';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'nl_checkins_team_id_fkey';
            columns: ['team_id'];
            isOneToOne: false;
            referencedRelation: 'nl_v_checkpoint_results';
            referencedColumns: ['team_id'];
          },
          {
            foreignKeyName: 'nl_checkins_team_id_fkey';
            columns: ['team_id'];
            isOneToOne: false;
            referencedRelation: 'nl_v_leaderboard';
            referencedColumns: ['team_id'];
          },
          {
            foreignKeyName: 'nl_checkins_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'nl_profiles';
            referencedColumns: ['user_id'];
          },
        ];
      };
      nl_checkpoints: {
        Row: {
          closes_at: string;
          judging_closed_at: string | null;
          key: Database['public']['Enums']['nl_checkpoint_key'];
          max_score: number;
          opens_at: string;
          title: string;
          updated_at: string;
        };
        Insert: {
          closes_at: string;
          judging_closed_at?: string | null;
          key: Database['public']['Enums']['nl_checkpoint_key'];
          max_score: number;
          opens_at: string;
          title: string;
          updated_at?: string;
        };
        Update: {
          closes_at?: string;
          judging_closed_at?: string | null;
          key?: Database['public']['Enums']['nl_checkpoint_key'];
          max_score?: number;
          opens_at?: string;
          title?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      nl_display_tokens: {
        Row: {
          id: number;
          rotated_at: string;
          token: string;
        };
        Insert: {
          id?: number;
          rotated_at?: string;
          token?: string;
        };
        Update: {
          id?: number;
          rotated_at?: string;
          token?: string;
        };
        Relationships: [];
      };
      nl_email_outbox: {
        Row: {
          attempts: number;
          body_html: string;
          created_at: string;
          dedupe_key: string;
          error: string | null;
          failed_at: string | null;
          id: string;
          request_id: number | null;
          requested_at: string | null;
          retried_at: string | null;
          sent_at: string | null;
          subject: string;
          template: string;
          to_email: string;
        };
        Insert: {
          attempts?: number;
          body_html: string;
          created_at?: string;
          dedupe_key: string;
          error?: string | null;
          failed_at?: string | null;
          id?: string;
          request_id?: number | null;
          requested_at?: string | null;
          retried_at?: string | null;
          sent_at?: string | null;
          subject: string;
          template: string;
          to_email: string;
        };
        Update: {
          attempts?: number;
          body_html?: string;
          created_at?: string;
          dedupe_key?: string;
          error?: string | null;
          failed_at?: string | null;
          id?: string;
          request_id?: number | null;
          requested_at?: string | null;
          retried_at?: string | null;
          sent_at?: string | null;
          subject?: string;
          template?: string;
          to_email?: string;
        };
        Relationships: [];
      };
      nl_event_settings: {
        Row: {
          checkin_closes_at: string;
          checkin_opens_at: string;
          checkin_place: string;
          checkin_reminder_at: string;
          commitment_text: string;
          consent_version: string;
          final_locked_at: string | null;
          finder_closes_at: string;
          finder_opens_at: string;
          freeze_at: string;
          id: number;
          match_accept_until_at: string;
          match_draft_at: string;
          max_team_size: number;
          max_teams: number;
          min_team_size: number;
          qr_visible_from: string;
          registration_closed_processed_at: string | null;
          registration_closes_at: string;
          registration_opens_at: string;
          reinstate_until_at: string;
          reveal_at: string;
          site_url: string;
          universities: string[];
          updated_at: string;
          updated_by: string | null;
          withdraw_deadline_at: string;
          withdraw_reminder_at: string;
        };
        Insert: {
          checkin_closes_at?: string;
          checkin_opens_at?: string;
          checkin_place?: string;
          checkin_reminder_at?: string;
          commitment_text?: string;
          consent_version?: string;
          final_locked_at?: string | null;
          finder_closes_at?: string;
          finder_opens_at?: string;
          freeze_at?: string;
          id?: number;
          match_accept_until_at?: string;
          match_draft_at?: string;
          max_team_size?: number;
          max_teams?: number;
          min_team_size?: number;
          qr_visible_from?: string;
          registration_closed_processed_at?: string | null;
          registration_closes_at?: string;
          registration_opens_at?: string;
          reinstate_until_at?: string;
          reveal_at?: string;
          site_url?: string;
          universities?: string[];
          updated_at?: string;
          updated_by?: string | null;
          withdraw_deadline_at?: string;
          withdraw_reminder_at?: string;
        };
        Update: {
          checkin_closes_at?: string;
          checkin_opens_at?: string;
          checkin_place?: string;
          checkin_reminder_at?: string;
          commitment_text?: string;
          consent_version?: string;
          final_locked_at?: string | null;
          finder_closes_at?: string;
          finder_opens_at?: string;
          freeze_at?: string;
          id?: number;
          match_accept_until_at?: string;
          match_draft_at?: string;
          max_team_size?: number;
          max_teams?: number;
          min_team_size?: number;
          qr_visible_from?: string;
          registration_closed_processed_at?: string | null;
          registration_closes_at?: string;
          registration_opens_at?: string;
          reinstate_until_at?: string;
          reveal_at?: string;
          site_url?: string;
          universities?: string[];
          updated_at?: string;
          updated_by?: string | null;
          withdraw_deadline_at?: string;
          withdraw_reminder_at?: string;
        };
        Relationships: [];
      };
      nl_export_snapshots: {
        Row: {
          base: string;
          data: Json;
          id: number;
          label: string;
          source_at: string;
          taken_at: string;
        };
        Insert: {
          base: string;
          data: Json;
          id?: never;
          label: string;
          source_at: string;
          taken_at?: string;
        };
        Update: {
          base?: string;
          data?: Json;
          id?: never;
          label?: string;
          source_at?: string;
          taken_at?: string;
        };
        Relationships: [];
      };
      nl_finder_cards: {
        Row: {
          intro: string;
          is_published: boolean;
          updated_at: string;
          user_id: string;
        };
        Insert: {
          intro?: string;
          is_published?: boolean;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          intro?: string;
          is_published?: boolean;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'nl_finder_cards_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: true;
            referencedRelation: 'nl_profiles';
            referencedColumns: ['user_id'];
          },
        ];
      };
      nl_judge_assignments: {
        Row: {
          assigned_at: string;
          panel_no: number;
          submission_id: string;
        };
        Insert: {
          assigned_at?: string;
          panel_no: number;
          submission_id: string;
        };
        Update: {
          assigned_at?: string;
          panel_no?: number;
          submission_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'nl_judge_assignments_panel_no_fkey';
            columns: ['panel_no'];
            isOneToOne: false;
            referencedRelation: 'nl_judge_panels';
            referencedColumns: ['panel_no'];
          },
          {
            foreignKeyName: 'nl_judge_assignments_submission_id_fkey';
            columns: ['submission_id'];
            isOneToOne: true;
            referencedRelation: 'nl_submissions';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'nl_judge_assignments_submission_id_fkey';
            columns: ['submission_id'];
            isOneToOne: true;
            referencedRelation: 'nl_v_checkpoint_results';
            referencedColumns: ['submission_id'];
          },
          {
            foreignKeyName: 'nl_judge_assignments_submission_id_fkey';
            columns: ['submission_id'];
            isOneToOne: true;
            referencedRelation: 'nl_v_speed_points';
            referencedColumns: ['submission_id'];
          },
        ];
      };
      nl_judge_panels: {
        Row: {
          judge_id: string | null;
          panel_no: number;
          updated_at: string;
        };
        Insert: {
          judge_id?: string | null;
          panel_no: number;
          updated_at?: string;
        };
        Update: {
          judge_id?: string | null;
          panel_no?: number;
          updated_at?: string;
        };
        Relationships: [];
      };
      nl_live_ticks: {
        Row: {
          at: string;
          id: number;
          topic: string;
        };
        Insert: {
          at?: string;
          id?: never;
          topic: string;
        };
        Update: {
          at?: string;
          id?: never;
          topic?: string;
        };
        Relationships: [];
      };
      nl_login_codes: {
        Row: {
          code_hash: string;
          expires_at: string;
          id: string;
          issued_at: string;
          issued_by: string;
          used_at: string | null;
          user_id: string;
        };
        Insert: {
          code_hash: string;
          expires_at: string;
          id?: string;
          issued_at?: string;
          issued_by: string;
          used_at?: string | null;
          user_id: string;
        };
        Update: {
          code_hash?: string;
          expires_at?: string;
          id?: string;
          issued_at?: string;
          issued_by?: string;
          used_at?: string | null;
          user_id?: string;
        };
        Relationships: [];
      };
      nl_match_proposals: {
        Row: {
          commitment_accepted_at: string | null;
          group_no: number;
          id: string;
          responded_at: string | null;
          run_id: string;
          status: Database['public']['Enums']['nl_proposal_status'];
          user_id: string;
        };
        Insert: {
          commitment_accepted_at?: string | null;
          group_no: number;
          id?: string;
          responded_at?: string | null;
          run_id: string;
          status?: Database['public']['Enums']['nl_proposal_status'];
          user_id: string;
        };
        Update: {
          commitment_accepted_at?: string | null;
          group_no?: number;
          id?: string;
          responded_at?: string | null;
          run_id?: string;
          status?: Database['public']['Enums']['nl_proposal_status'];
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'nl_match_proposals_run_id_fkey';
            columns: ['run_id'];
            isOneToOne: false;
            referencedRelation: 'nl_match_runs';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'nl_match_proposals_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'nl_profiles';
            referencedColumns: ['user_id'];
          },
        ];
      };
      nl_match_runs: {
        Row: {
          created_at: string;
          created_by: string | null;
          finalized_at: string | null;
          id: string;
          params: Json;
          published_at: string | null;
          published_by: string | null;
          status: Database['public']['Enums']['nl_match_run_status'];
          summary: Json;
        };
        Insert: {
          created_at?: string;
          created_by?: string | null;
          finalized_at?: string | null;
          id?: string;
          params?: Json;
          published_at?: string | null;
          published_by?: string | null;
          status?: Database['public']['Enums']['nl_match_run_status'];
          summary?: Json;
        };
        Update: {
          created_at?: string;
          created_by?: string | null;
          finalized_at?: string | null;
          id?: string;
          params?: Json;
          published_at?: string | null;
          published_by?: string | null;
          status?: Database['public']['Enums']['nl_match_run_status'];
          summary?: Json;
        };
        Relationships: [];
      };
      nl_profiles: {
        Row: {
          background: Database['public']['Enums']['nl_background'];
          consent_at: string;
          consent_version: string;
          created_at: string;
          email: string;
          full_name: string;
          is_adult_confirmed: boolean;
          is_undergrad_confirmed: boolean;
          student_id: string;
          university: string;
          university_is_other: boolean;
          updated_at: string;
          user_id: string;
        };
        Insert: {
          background: Database['public']['Enums']['nl_background'];
          consent_at: string;
          consent_version: string;
          created_at?: string;
          email: string;
          full_name: string;
          is_adult_confirmed: boolean;
          is_undergrad_confirmed: boolean;
          student_id: string;
          university: string;
          university_is_other?: boolean;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          background?: Database['public']['Enums']['nl_background'];
          consent_at?: string;
          consent_version?: string;
          created_at?: string;
          email?: string;
          full_name?: string;
          is_adult_confirmed?: boolean;
          is_undergrad_confirmed?: boolean;
          student_id?: string;
          university?: string;
          university_is_other?: boolean;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      nl_reveal_state: {
        Row: {
          finished_at: string | null;
          id: number;
          started_at: string | null;
          step: number;
          updated_at: string;
        };
        Insert: {
          finished_at?: string | null;
          id?: number;
          started_at?: string | null;
          step?: number;
          updated_at?: string;
        };
        Update: {
          finished_at?: string | null;
          id?: number;
          started_at?: string | null;
          step?: number;
          updated_at?: string;
        };
        Relationships: [];
      };
      nl_rubric_criteria: {
        Row: {
          checkpoint_key: Database['public']['Enums']['nl_checkpoint_key'];
          id: string;
          label: string;
          max_points: number;
          position: number;
        };
        Insert: {
          checkpoint_key: Database['public']['Enums']['nl_checkpoint_key'];
          id?: string;
          label: string;
          max_points: number;
          position: number;
        };
        Update: {
          checkpoint_key?: Database['public']['Enums']['nl_checkpoint_key'];
          id?: string;
          label?: string;
          max_points?: number;
          position?: number;
        };
        Relationships: [
          {
            foreignKeyName: 'nl_rubric_criteria_checkpoint_key_fkey';
            columns: ['checkpoint_key'];
            isOneToOne: false;
            referencedRelation: 'nl_checkpoints';
            referencedColumns: ['key'];
          },
          {
            foreignKeyName: 'nl_rubric_criteria_checkpoint_key_fkey';
            columns: ['checkpoint_key'];
            isOneToOne: false;
            referencedRelation: 'nl_v_checkpoint_results';
            referencedColumns: ['checkpoint_key'];
          },
        ];
      };
      nl_score_overrides: {
        Row: {
          at: string;
          by_admin: string;
          reason: string;
          submission_id: string;
          total: number;
        };
        Insert: {
          at?: string;
          by_admin: string;
          reason: string;
          submission_id: string;
          total: number;
        };
        Update: {
          at?: string;
          by_admin?: string;
          reason?: string;
          submission_id?: string;
          total?: number;
        };
        Relationships: [
          {
            foreignKeyName: 'nl_score_overrides_submission_id_fkey';
            columns: ['submission_id'];
            isOneToOne: true;
            referencedRelation: 'nl_submissions';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'nl_score_overrides_submission_id_fkey';
            columns: ['submission_id'];
            isOneToOne: true;
            referencedRelation: 'nl_v_checkpoint_results';
            referencedColumns: ['submission_id'];
          },
          {
            foreignKeyName: 'nl_score_overrides_submission_id_fkey';
            columns: ['submission_id'];
            isOneToOne: true;
            referencedRelation: 'nl_v_speed_points';
            referencedColumns: ['submission_id'];
          },
        ];
      };
      nl_scores: {
        Row: {
          judge_id: string;
          not_genuine: boolean;
          not_genuine_note: string | null;
          points: Json;
          scored_at: string;
          submission_id: string;
          total: number;
          updated_at: string;
        };
        Insert: {
          judge_id: string;
          not_genuine?: boolean;
          not_genuine_note?: string | null;
          points: Json;
          scored_at?: string;
          submission_id: string;
          total: number;
          updated_at?: string;
        };
        Update: {
          judge_id?: string;
          not_genuine?: boolean;
          not_genuine_note?: string | null;
          points?: Json;
          scored_at?: string;
          submission_id?: string;
          total?: number;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'nl_scores_submission_id_fkey';
            columns: ['submission_id'];
            isOneToOne: true;
            referencedRelation: 'nl_submissions';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'nl_scores_submission_id_fkey';
            columns: ['submission_id'];
            isOneToOne: true;
            referencedRelation: 'nl_v_checkpoint_results';
            referencedColumns: ['submission_id'];
          },
          {
            foreignKeyName: 'nl_scores_submission_id_fkey';
            columns: ['submission_id'];
            isOneToOne: true;
            referencedRelation: 'nl_v_speed_points';
            referencedColumns: ['submission_id'];
          },
        ];
      };
      nl_sign_in_tries: {
        Row: {
          email_hash: string;
          started_at: string;
          tries: number;
        };
        Insert: {
          email_hash: string;
          started_at?: string;
          tries: number;
        };
        Update: {
          email_hash?: string;
          started_at?: string;
          tries?: number;
        };
        Relationships: [];
      };
      nl_staff: {
        Row: {
          granted_at: string;
          granted_by: string | null;
          role: Database['public']['Enums']['nl_staff_role'];
          user_id: string;
        };
        Insert: {
          granted_at?: string;
          granted_by?: string | null;
          role: Database['public']['Enums']['nl_staff_role'];
          user_id: string;
        };
        Update: {
          granted_at?: string;
          granted_by?: string | null;
          role?: Database['public']['Enums']['nl_staff_role'];
          user_id?: string;
        };
        Relationships: [];
      };
      nl_staff_invites: {
        Row: {
          claimed_at: string | null;
          claimed_by: string | null;
          created_at: string;
          email: string;
          id: string;
          invited_by: string | null;
          role: Database['public']['Enums']['nl_staff_role'];
        };
        Insert: {
          claimed_at?: string | null;
          claimed_by?: string | null;
          created_at?: string;
          email: string;
          id?: string;
          invited_by?: string | null;
          role: Database['public']['Enums']['nl_staff_role'];
        };
        Update: {
          claimed_at?: string | null;
          claimed_by?: string | null;
          created_at?: string;
          email?: string;
          id?: string;
          invited_by?: string | null;
          role?: Database['public']['Enums']['nl_staff_role'];
        };
        Relationships: [];
      };
      nl_submission_versions: {
        Row: {
          ai_tools: string | null;
          demo_url: string | null;
          description: string | null;
          file_pages: number | null;
          file_path: string | null;
          file_size: number | null;
          flow_path: string | null;
          flow_size: number | null;
          id: string;
          seq: number;
          speed_eligible: boolean;
          submission_id: string;
          submitted_at: string;
          submitted_by: string;
          url_check: Json | null;
          version_no: number;
        };
        Insert: {
          ai_tools?: string | null;
          demo_url?: string | null;
          description?: string | null;
          file_pages?: number | null;
          file_path?: string | null;
          file_size?: number | null;
          flow_path?: string | null;
          flow_size?: number | null;
          id?: string;
          seq?: never;
          speed_eligible: boolean;
          submission_id: string;
          submitted_at?: string;
          submitted_by: string;
          url_check?: Json | null;
          version_no: number;
        };
        Update: {
          ai_tools?: string | null;
          demo_url?: string | null;
          description?: string | null;
          file_pages?: number | null;
          file_path?: string | null;
          file_size?: number | null;
          flow_path?: string | null;
          flow_size?: number | null;
          id?: string;
          seq?: never;
          speed_eligible?: boolean;
          submission_id?: string;
          submitted_at?: string;
          submitted_by?: string;
          url_check?: Json | null;
          version_no?: number;
        };
        Relationships: [
          {
            foreignKeyName: 'nl_submission_versions_submission_id_fkey';
            columns: ['submission_id'];
            isOneToOne: false;
            referencedRelation: 'nl_submissions';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'nl_submission_versions_submission_id_fkey';
            columns: ['submission_id'];
            isOneToOne: false;
            referencedRelation: 'nl_v_checkpoint_results';
            referencedColumns: ['submission_id'];
          },
          {
            foreignKeyName: 'nl_submission_versions_submission_id_fkey';
            columns: ['submission_id'];
            isOneToOne: false;
            referencedRelation: 'nl_v_speed_points';
            referencedColumns: ['submission_id'];
          },
          {
            foreignKeyName: 'nl_submission_versions_submitted_by_fkey';
            columns: ['submitted_by'];
            isOneToOne: false;
            referencedRelation: 'nl_profiles';
            referencedColumns: ['user_id'];
          },
        ];
      };
      nl_submissions: {
        Row: {
          checkpoint_key: Database['public']['Enums']['nl_checkpoint_key'];
          created_at: string;
          current_version_id: string | null;
          id: string;
          speed_revoke_reason: string | null;
          speed_revoked_at: string | null;
          speed_revoked_by: string | null;
          team_id: string;
        };
        Insert: {
          checkpoint_key: Database['public']['Enums']['nl_checkpoint_key'];
          created_at?: string;
          current_version_id?: string | null;
          id?: string;
          speed_revoke_reason?: string | null;
          speed_revoked_at?: string | null;
          speed_revoked_by?: string | null;
          team_id: string;
        };
        Update: {
          checkpoint_key?: Database['public']['Enums']['nl_checkpoint_key'];
          created_at?: string;
          current_version_id?: string | null;
          id?: string;
          speed_revoke_reason?: string | null;
          speed_revoked_at?: string | null;
          speed_revoked_by?: string | null;
          team_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'nl_submissions_checkpoint_key_fkey';
            columns: ['checkpoint_key'];
            isOneToOne: false;
            referencedRelation: 'nl_checkpoints';
            referencedColumns: ['key'];
          },
          {
            foreignKeyName: 'nl_submissions_checkpoint_key_fkey';
            columns: ['checkpoint_key'];
            isOneToOne: false;
            referencedRelation: 'nl_v_checkpoint_results';
            referencedColumns: ['checkpoint_key'];
          },
          {
            foreignKeyName: 'nl_submissions_current_fk';
            columns: ['current_version_id'];
            isOneToOne: false;
            referencedRelation: 'nl_submission_versions';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'nl_submissions_team_id_fkey';
            columns: ['team_id'];
            isOneToOne: false;
            referencedRelation: 'nl_teams';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'nl_submissions_team_id_fkey';
            columns: ['team_id'];
            isOneToOne: false;
            referencedRelation: 'nl_v_checkpoint_results';
            referencedColumns: ['team_id'];
          },
          {
            foreignKeyName: 'nl_submissions_team_id_fkey';
            columns: ['team_id'];
            isOneToOne: false;
            referencedRelation: 'nl_v_leaderboard';
            referencedColumns: ['team_id'];
          },
        ];
      };
      nl_team_members: {
        Row: {
          joined_at: string;
          joined_via: Database['public']['Enums']['nl_join_source'];
          member_role: Database['public']['Enums']['nl_member_role'];
          team_id: string;
          user_id: string;
        };
        Insert: {
          joined_at?: string;
          joined_via: Database['public']['Enums']['nl_join_source'];
          member_role?: Database['public']['Enums']['nl_member_role'];
          team_id: string;
          user_id: string;
        };
        Update: {
          joined_at?: string;
          joined_via?: Database['public']['Enums']['nl_join_source'];
          member_role?: Database['public']['Enums']['nl_member_role'];
          team_id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'nl_team_members_team_id_fkey';
            columns: ['team_id'];
            isOneToOne: false;
            referencedRelation: 'nl_teams';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'nl_team_members_team_id_fkey';
            columns: ['team_id'];
            isOneToOne: false;
            referencedRelation: 'nl_v_checkpoint_results';
            referencedColumns: ['team_id'];
          },
          {
            foreignKeyName: 'nl_team_members_team_id_fkey';
            columns: ['team_id'];
            isOneToOne: false;
            referencedRelation: 'nl_v_leaderboard';
            referencedColumns: ['team_id'];
          },
          {
            foreignKeyName: 'nl_team_members_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: true;
            referencedRelation: 'nl_profiles';
            referencedColumns: ['user_id'];
          },
        ];
      };
      nl_team_requests: {
        Row: {
          created_at: string;
          created_by: string;
          direction: Database['public']['Enums']['nl_request_direction'];
          id: string;
          message: string | null;
          responded_at: string | null;
          responded_by: string | null;
          status: Database['public']['Enums']['nl_request_status'];
          team_id: string;
          user_id: string;
        };
        Insert: {
          created_at?: string;
          created_by: string;
          direction: Database['public']['Enums']['nl_request_direction'];
          id?: string;
          message?: string | null;
          responded_at?: string | null;
          responded_by?: string | null;
          status?: Database['public']['Enums']['nl_request_status'];
          team_id: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          created_by?: string;
          direction?: Database['public']['Enums']['nl_request_direction'];
          id?: string;
          message?: string | null;
          responded_at?: string | null;
          responded_by?: string | null;
          status?: Database['public']['Enums']['nl_request_status'];
          team_id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'nl_team_requests_team_id_fkey';
            columns: ['team_id'];
            isOneToOne: false;
            referencedRelation: 'nl_teams';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'nl_team_requests_team_id_fkey';
            columns: ['team_id'];
            isOneToOne: false;
            referencedRelation: 'nl_v_checkpoint_results';
            referencedColumns: ['team_id'];
          },
          {
            foreignKeyName: 'nl_team_requests_team_id_fkey';
            columns: ['team_id'];
            isOneToOne: false;
            referencedRelation: 'nl_v_leaderboard';
            referencedColumns: ['team_id'];
          },
          {
            foreignKeyName: 'nl_team_requests_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'nl_profiles';
            referencedColumns: ['user_id'];
          },
        ];
      };
      nl_teams: {
        Row: {
          captain_since: string;
          committed_at: string | null;
          committed_by: string | null;
          created_at: string;
          created_by: string | null;
          id: string;
          invite_code: string;
          is_matched: boolean;
          looking_for: string | null;
          min_size_reached_at: string | null;
          name: string;
          name_key: string;
          no_show_at: string | null;
          no_show_by: string | null;
          no_show_reason: string | null;
          open_to_members: boolean;
          registered_at: string | null;
          registered_via:
            | Database['public']['Enums']['nl_registration_route']
            | null;
          status: Database['public']['Enums']['nl_team_status'];
          updated_at: string;
          withdraw_reason: string | null;
          withdrawn_at: string | null;
          withdrawn_by: string | null;
        };
        Insert: {
          captain_since?: string;
          committed_at?: string | null;
          committed_by?: string | null;
          created_at?: string;
          created_by?: string | null;
          id?: string;
          invite_code: string;
          is_matched?: boolean;
          looking_for?: string | null;
          min_size_reached_at?: string | null;
          name: string;
          name_key: string;
          no_show_at?: string | null;
          no_show_by?: string | null;
          no_show_reason?: string | null;
          open_to_members?: boolean;
          registered_at?: string | null;
          registered_via?:
            | Database['public']['Enums']['nl_registration_route']
            | null;
          status?: Database['public']['Enums']['nl_team_status'];
          updated_at?: string;
          withdraw_reason?: string | null;
          withdrawn_at?: string | null;
          withdrawn_by?: string | null;
        };
        Update: {
          captain_since?: string;
          committed_at?: string | null;
          committed_by?: string | null;
          created_at?: string;
          created_by?: string | null;
          id?: string;
          invite_code?: string;
          is_matched?: boolean;
          looking_for?: string | null;
          min_size_reached_at?: string | null;
          name?: string;
          name_key?: string;
          no_show_at?: string | null;
          no_show_by?: string | null;
          no_show_reason?: string | null;
          open_to_members?: boolean;
          registered_at?: string | null;
          registered_via?:
            | Database['public']['Enums']['nl_registration_route']
            | null;
          status?: Database['public']['Enums']['nl_team_status'];
          updated_at?: string;
          withdraw_reason?: string | null;
          withdrawn_at?: string | null;
          withdrawn_by?: string | null;
        };
        Relationships: [];
      };
    };
    Views: {
      nl_v_checkpoint_results: {
        Row: {
          adjusted: boolean | null;
          checkpoint_key:
            | Database['public']['Enums']['nl_checkpoint_key']
            | null;
          judge_score: number | null;
          speed_place: number | null;
          speed_points: number | null;
          speed_revoked: boolean | null;
          submission_id: string | null;
          submitted: boolean | null;
          submitted_at: string | null;
          team_id: string | null;
        };
        Relationships: [];
      };
      nl_v_leaderboard: {
        Row: {
          any_revoked: boolean | null;
          cp1: number | null;
          cp2: number | null;
          cp3: number | null;
          cp3_at: string | null;
          pending: boolean | null;
          place_cp1: number | null;
          place_cp2: number | null;
          place_cp3: number | null;
          rank: number | null;
          speed_cp1: number | null;
          speed_cp2: number | null;
          speed_cp3: number | null;
          speed_total: number | null;
          team_id: string | null;
          team_name: string | null;
          total: number | null;
        };
        Relationships: [];
      };
      nl_v_speed_points: {
        Row: {
          checkpoint_key:
            | Database['public']['Enums']['nl_checkpoint_key']
            | null;
          place: number | null;
          points: number | null;
          revoked: boolean | null;
          submission_id: string | null;
          submitted_at: string | null;
          team_id: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'nl_submissions_checkpoint_key_fkey';
            columns: ['checkpoint_key'];
            isOneToOne: false;
            referencedRelation: 'nl_checkpoints';
            referencedColumns: ['key'];
          },
          {
            foreignKeyName: 'nl_submissions_checkpoint_key_fkey';
            columns: ['checkpoint_key'];
            isOneToOne: false;
            referencedRelation: 'nl_v_checkpoint_results';
            referencedColumns: ['checkpoint_key'];
          },
          {
            foreignKeyName: 'nl_submissions_team_id_fkey';
            columns: ['team_id'];
            isOneToOne: false;
            referencedRelation: 'nl_teams';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'nl_submissions_team_id_fkey';
            columns: ['team_id'];
            isOneToOne: false;
            referencedRelation: 'nl_v_checkpoint_results';
            referencedColumns: ['team_id'];
          },
          {
            foreignKeyName: 'nl_submissions_team_id_fkey';
            columns: ['team_id'];
            isOneToOne: false;
            referencedRelation: 'nl_v_leaderboard';
            referencedColumns: ['team_id'];
          },
        ];
      };
    };
    Functions: {
      nl_add_member: {
        Args: {
          p_role?: Database['public']['Enums']['nl_member_role'];
          p_source: Database['public']['Enums']['nl_join_source'];
          p_team: string;
          p_user: string;
        };
        Returns: undefined;
      };
      nl_admin_add_member: {
        Args: { p_reason: string; p_team_id: string; p_user_id: string };
        Returns: undefined;
      };
      nl_admin_adjust_checkpoint: {
        Args: {
          p_closes_at: string;
          p_key: Database['public']['Enums']['nl_checkpoint_key'];
          p_op: string;
          p_opens_at: string;
          p_reason: string;
        };
        Returns: {
          closes_at: string;
          judging_closed_at: string | null;
          key: Database['public']['Enums']['nl_checkpoint_key'];
          max_score: number;
          opens_at: string;
          title: string;
          updated_at: string;
        };
        SetofOptions: {
          from: '*';
          to: 'nl_checkpoints';
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      nl_admin_board_extras: { Args: never; Returns: Json };
      nl_admin_close_judging: {
        Args: {
          p_key: Database['public']['Enums']['nl_checkpoint_key'];
          p_reason?: string;
        };
        Returns: {
          closes_at: string;
          judging_closed_at: string | null;
          key: Database['public']['Enums']['nl_checkpoint_key'];
          max_score: number;
          opens_at: string;
          title: string;
          updated_at: string;
        };
        SetofOptions: {
          from: '*';
          to: 'nl_checkpoints';
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      nl_admin_dashboard: { Args: never; Returns: Json };
      nl_admin_discard_match_run: {
        Args: { p_reason: string; p_run_id: string };
        Returns: undefined;
      };
      nl_admin_display_token: { Args: never; Returns: string };
      nl_admin_disqualify_team: {
        Args: { p_reason: string; p_team_id: string };
        Returns: {
          captain_since: string;
          committed_at: string | null;
          committed_by: string | null;
          created_at: string;
          created_by: string | null;
          id: string;
          invite_code: string;
          is_matched: boolean;
          looking_for: string | null;
          min_size_reached_at: string | null;
          name: string;
          name_key: string;
          no_show_at: string | null;
          no_show_by: string | null;
          no_show_reason: string | null;
          open_to_members: boolean;
          registered_at: string | null;
          registered_via:
            | Database['public']['Enums']['nl_registration_route']
            | null;
          status: Database['public']['Enums']['nl_team_status'];
          updated_at: string;
          withdraw_reason: string | null;
          withdrawn_at: string | null;
          withdrawn_by: string | null;
        };
        SetofOptions: {
          from: '*';
          to: 'nl_teams';
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      nl_admin_export: { Args: { p_kind: string }; Returns: Json };
      nl_admin_failed_emails: {
        Args: never;
        Returns: {
          attempts: number;
          created_at: string;
          error: string;
          id: string;
          template: string;
          to_email: string;
        }[];
      };
      nl_admin_final_lock: {
        Args: never;
        Returns: {
          checkin_closes_at: string;
          checkin_opens_at: string;
          checkin_place: string;
          checkin_reminder_at: string;
          commitment_text: string;
          consent_version: string;
          final_locked_at: string | null;
          finder_closes_at: string;
          finder_opens_at: string;
          freeze_at: string;
          id: number;
          match_accept_until_at: string;
          match_draft_at: string;
          max_team_size: number;
          max_teams: number;
          min_team_size: number;
          qr_visible_from: string;
          registration_closed_processed_at: string | null;
          registration_closes_at: string;
          registration_opens_at: string;
          reinstate_until_at: string;
          reveal_at: string;
          site_url: string;
          universities: string[];
          updated_at: string;
          updated_by: string | null;
          withdraw_deadline_at: string;
          withdraw_reminder_at: string;
        };
        SetofOptions: {
          from: '*';
          to: 'nl_event_settings';
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      nl_admin_invite_staff: {
        Args: {
          p_email: string;
          p_reason: string;
          p_role: Database['public']['Enums']['nl_staff_role'];
        };
        Returns: {
          claimed_at: string | null;
          claimed_by: string | null;
          created_at: string;
          email: string;
          id: string;
          invited_by: string | null;
          role: Database['public']['Enums']['nl_staff_role'];
        };
        SetofOptions: {
          from: '*';
          to: 'nl_staff_invites';
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      nl_admin_issue_login_code: {
        Args: { p_email: string; p_reason: string };
        Returns: string;
      };
      nl_admin_judging_overview: {
        Args: never;
        Returns: {
          checkpoint_key: Database['public']['Enums']['nl_checkpoint_key'];
          judge_email: string;
          judge_total: number;
          not_genuine: boolean;
          not_genuine_note: string;
          override_total: number;
          panel_no: number;
          scored_by: string;
          speed_place: number;
          speed_points: number;
          speed_revoked: boolean;
          submission_id: string;
          team_id: string;
          team_name: string;
          team_no: number;
        }[];
      };
      nl_admin_leaderboard: {
        Args: never;
        Returns: {
          any_revoked: boolean;
          cp1: number;
          cp2: number;
          cp3: number;
          is_new: boolean;
          moved: number;
          pending: boolean;
          place_cp1: number;
          place_cp2: number;
          place_cp3: number;
          rank: number;
          speed_cp1: number;
          speed_cp2: number;
          speed_cp3: number;
          speed_total: number;
          team_id: string;
          team_name: string;
          total: number;
        }[];
      };
      nl_admin_mark_no_show: {
        Args: { p_reason: string; p_team_id: string };
        Returns: {
          captain_since: string;
          committed_at: string | null;
          committed_by: string | null;
          created_at: string;
          created_by: string | null;
          id: string;
          invite_code: string;
          is_matched: boolean;
          looking_for: string | null;
          min_size_reached_at: string | null;
          name: string;
          name_key: string;
          no_show_at: string | null;
          no_show_by: string | null;
          no_show_reason: string | null;
          open_to_members: boolean;
          registered_at: string | null;
          registered_via:
            | Database['public']['Enums']['nl_registration_route']
            | null;
          status: Database['public']['Enums']['nl_team_status'];
          updated_at: string;
          withdraw_reason: string | null;
          withdrawn_at: string | null;
          withdrawn_by: string | null;
        };
        SetofOptions: {
          from: '*';
          to: 'nl_teams';
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      nl_admin_move_member: {
        Args: { p_reason: string; p_to_team_id: string; p_user_id: string };
        Returns: undefined;
      };
      nl_admin_move_submission: {
        Args: {
          p_delete_score?: boolean;
          p_panel_no: number;
          p_reason: string;
          p_submission_id: string;
        };
        Returns: {
          assigned_at: string;
          panel_no: number;
          submission_id: string;
        };
        SetofOptions: {
          from: '*';
          to: 'nl_judge_assignments';
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      nl_admin_override_score: {
        Args: { p_reason: string; p_submission_id: string; p_total: number };
        Returns: undefined;
      };
      nl_admin_publish_match_run: {
        Args: { p_reason: string; p_run_id: string };
        Returns: {
          created_at: string;
          created_by: string | null;
          finalized_at: string | null;
          id: string;
          params: Json;
          published_at: string | null;
          published_by: string | null;
          status: Database['public']['Enums']['nl_match_run_status'];
          summary: Json;
        };
        SetofOptions: {
          from: '*';
          to: 'nl_match_runs';
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      nl_admin_reinstate_team: {
        Args: { p_reason: string; p_team_id: string };
        Returns: {
          captain_since: string;
          committed_at: string | null;
          committed_by: string | null;
          created_at: string;
          created_by: string | null;
          id: string;
          invite_code: string;
          is_matched: boolean;
          looking_for: string | null;
          min_size_reached_at: string | null;
          name: string;
          name_key: string;
          no_show_at: string | null;
          no_show_by: string | null;
          no_show_reason: string | null;
          open_to_members: boolean;
          registered_at: string | null;
          registered_via:
            | Database['public']['Enums']['nl_registration_route']
            | null;
          status: Database['public']['Enums']['nl_team_status'];
          updated_at: string;
          withdraw_reason: string | null;
          withdrawn_at: string | null;
          withdrawn_by: string | null;
        };
        SetofOptions: {
          from: '*';
          to: 'nl_teams';
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      nl_admin_remove_member: {
        Args: { p_reason: string; p_team_id: string; p_user_id: string };
        Returns: undefined;
      };
      nl_admin_reopen_judging: {
        Args: {
          p_key: Database['public']['Enums']['nl_checkpoint_key'];
          p_reason: string;
        };
        Returns: {
          closes_at: string;
          judging_closed_at: string | null;
          key: Database['public']['Enums']['nl_checkpoint_key'];
          max_score: number;
          opens_at: string;
          title: string;
          updated_at: string;
        };
        SetofOptions: {
          from: '*';
          to: 'nl_checkpoints';
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      nl_admin_retry_emails: { Args: never; Returns: number };
      nl_admin_reveal_next: {
        Args: { p_from_step: number };
        Returns: {
          finished_at: string | null;
          id: number;
          started_at: string | null;
          step: number;
          updated_at: string;
        };
        SetofOptions: {
          from: '*';
          to: 'nl_reveal_state';
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      nl_admin_rotate_display_token: {
        Args: { p_reason: string };
        Returns: string;
      };
      nl_admin_set_captain: {
        Args: { p_reason: string; p_team_id: string; p_user_id: string };
        Returns: undefined;
      };
      nl_admin_set_match_group: {
        Args: {
          p_group_no?: number;
          p_reason: string;
          p_run_id: string;
          p_user_id: string;
        };
        Returns: undefined;
      };
      nl_admin_set_panel_judge: {
        Args: { p_judge_id: string; p_panel_no: number; p_reason: string };
        Returns: {
          judge_id: string | null;
          panel_no: number;
          updated_at: string;
        };
        SetofOptions: {
          from: '*';
          to: 'nl_judge_panels';
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      nl_admin_set_speed_revoked: {
        Args: { p_reason: string; p_revoked: boolean; p_submission_id: string };
        Returns: {
          checkpoint_key: Database['public']['Enums']['nl_checkpoint_key'];
          created_at: string;
          current_version_id: string | null;
          id: string;
          speed_revoke_reason: string | null;
          speed_revoked_at: string | null;
          speed_revoked_by: string | null;
          team_id: string;
        };
        SetofOptions: {
          from: '*';
          to: 'nl_submissions';
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      nl_admin_snapshot_export: {
        Args: { p_id: number; p_kind: string };
        Returns: Json;
      };
      nl_admin_snapshots: {
        Args: never;
        Returns: {
          id: number;
          label: string;
          taken_at: string;
        }[];
      };
      nl_admin_undo_checkin: {
        Args: { p_reason: string; p_user_id: string };
        Returns: {
          checked_in_at: string;
          checked_in_by: string;
          id: string;
          team_id: string;
          undo_reason: string | null;
          undone_at: string | null;
          undone_by: string | null;
          user_id: string;
        };
        SetofOptions: {
          from: '*';
          to: 'nl_checkins';
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      nl_admin_update_profile: {
        Args: {
          p_background: Database['public']['Enums']['nl_background'];
          p_full_name: string;
          p_reason: string;
          p_student_id: string;
          p_university: string;
          p_university_is_other: boolean;
          p_user_id: string;
        };
        Returns: {
          background: Database['public']['Enums']['nl_background'];
          consent_at: string;
          consent_version: string;
          created_at: string;
          email: string;
          full_name: string;
          is_adult_confirmed: boolean;
          is_undergrad_confirmed: boolean;
          student_id: string;
          university: string;
          university_is_other: boolean;
          updated_at: string;
          user_id: string;
        };
        SetofOptions: {
          from: '*';
          to: 'nl_profiles';
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      nl_admin_update_rubric: {
        Args: {
          p_criteria: Json;
          p_key: Database['public']['Enums']['nl_checkpoint_key'];
          p_reason: string;
        };
        Returns: {
          checkpoint_key: Database['public']['Enums']['nl_checkpoint_key'];
          id: string;
          label: string;
          max_points: number;
          position: number;
        }[];
        SetofOptions: {
          from: '*';
          to: 'nl_rubric_criteria';
          isOneToOne: false;
          isSetofReturn: true;
        };
      };
      nl_admin_update_settings: {
        Args: { p_patch: Json; p_reason: string };
        Returns: {
          checkin_closes_at: string;
          checkin_opens_at: string;
          checkin_place: string;
          checkin_reminder_at: string;
          commitment_text: string;
          consent_version: string;
          final_locked_at: string | null;
          finder_closes_at: string;
          finder_opens_at: string;
          freeze_at: string;
          id: number;
          match_accept_until_at: string;
          match_draft_at: string;
          max_team_size: number;
          max_teams: number;
          min_team_size: number;
          qr_visible_from: string;
          registration_closed_processed_at: string | null;
          registration_closes_at: string;
          registration_opens_at: string;
          reinstate_until_at: string;
          reveal_at: string;
          site_url: string;
          universities: string[];
          updated_at: string;
          updated_by: string | null;
          withdraw_deadline_at: string;
          withdraw_reminder_at: string;
        };
        SetofOptions: {
          from: '*';
          to: 'nl_event_settings';
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      nl_admin_withdraw_team: {
        Args: { p_reason: string; p_team_id: string };
        Returns: {
          captain_since: string;
          committed_at: string | null;
          committed_by: string | null;
          created_at: string;
          created_by: string | null;
          id: string;
          invite_code: string;
          is_matched: boolean;
          looking_for: string | null;
          min_size_reached_at: string | null;
          name: string;
          name_key: string;
          no_show_at: string | null;
          no_show_by: string | null;
          no_show_reason: string | null;
          open_to_members: boolean;
          registered_at: string | null;
          registered_via:
            | Database['public']['Enums']['nl_registration_route']
            | null;
          status: Database['public']['Enums']['nl_team_status'];
          updated_at: string;
          withdraw_reason: string | null;
          withdrawn_at: string | null;
          withdrawn_by: string | null;
        };
        SetofOptions: {
          from: '*';
          to: 'nl_teams';
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      nl_after_join: {
        Args: { p_team: string; p_user: string };
        Returns: undefined;
      };
      nl_after_member_left: { Args: { p_team: string }; Returns: undefined };
      nl_am_checkin_staff: { Args: never; Returns: boolean };
      nl_assign_checkpoint: {
        Args: { p_key: Database['public']['Enums']['nl_checkpoint_key'] };
        Returns: number;
      };
      nl_assign_due: { Args: never; Returns: undefined };
      nl_audit: {
        Args: {
          p_action: string;
          p_after: Json;
          p_before: Json;
          p_reason?: string;
          p_target_id: string;
          p_target_table: string;
        };
        Returns: undefined;
      };
      nl_board_rows: { Args: never; Returns: Json };
      nl_board_state: { Args: never; Returns: Json };
      nl_build_match_draft: {
        Args: never;
        Returns: {
          created_at: string;
          created_by: string | null;
          finalized_at: string | null;
          id: string;
          params: Json;
          published_at: string | null;
          published_by: string | null;
          status: Database['public']['Enums']['nl_match_run_status'];
          summary: Json;
        };
        SetofOptions: {
          from: '*';
          to: 'nl_match_runs';
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      nl_can_read_submission_file: {
        Args: { p_path: string };
        Returns: boolean;
      };
      nl_can_upload_submission_file: {
        Args: { p_path: string };
        Returns: boolean;
      };
      nl_cancel_team_request: {
        Args: { p_request_id: string };
        Returns: undefined;
      };
      nl_check_in: {
        Args: { p_code: string };
        Returns: {
          already: boolean;
          checked_in_at: string;
          checked_in_by_email: string;
          user_id: string;
        }[];
      };
      nl_checkin_counts: {
        Args: never;
        Returns: {
          people_checked_in: number;
          registered_teams: number;
          teams_checked_in: number;
        }[];
      };
      nl_checkin_lookup: {
        Args: { p_code: string };
        Returns: {
          checked_in_at: string;
          checked_in_by_email: string;
          full_name: string;
          student_id: string;
          team_id: string;
          team_name: string;
          team_status: Database['public']['Enums']['nl_team_status'];
          university: string;
          user_id: string;
        }[];
      };
      nl_checkpoint_accepts: {
        Args: { p_at: string; p_closes_at: string; p_opens_at: string };
        Returns: boolean;
      };
      nl_checkpoint_has_scores: {
        Args: { p_key: Database['public']['Enums']['nl_checkpoint_key'] };
        Returns: boolean;
      };
      nl_claim_staff_invites: {
        Args: never;
        Returns: Database['public']['Enums']['nl_staff_role'][];
      };
      nl_close_registration: { Args: never; Returns: string };
      nl_commit_team: {
        Args: { p_commitment: boolean };
        Returns: {
          captain_since: string;
          committed_at: string | null;
          committed_by: string | null;
          created_at: string;
          created_by: string | null;
          id: string;
          invite_code: string;
          is_matched: boolean;
          looking_for: string | null;
          min_size_reached_at: string | null;
          name: string;
          name_key: string;
          no_show_at: string | null;
          no_show_by: string | null;
          no_show_reason: string | null;
          open_to_members: boolean;
          registered_at: string | null;
          registered_via:
            | Database['public']['Enums']['nl_registration_route']
            | null;
          status: Database['public']['Enums']['nl_team_status'];
          updated_at: string;
          withdraw_reason: string | null;
          withdrawn_at: string | null;
          withdrawn_by: string | null;
        };
        SetofOptions: {
          from: '*';
          to: 'nl_teams';
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      nl_create_team: {
        Args: { p_name: string };
        Returns: {
          captain_since: string;
          committed_at: string | null;
          committed_by: string | null;
          created_at: string;
          created_by: string | null;
          id: string;
          invite_code: string;
          is_matched: boolean;
          looking_for: string | null;
          min_size_reached_at: string | null;
          name: string;
          name_key: string;
          no_show_at: string | null;
          no_show_by: string | null;
          no_show_reason: string | null;
          open_to_members: boolean;
          registered_at: string | null;
          registered_via:
            | Database['public']['Enums']['nl_registration_route']
            | null;
          status: Database['public']['Enums']['nl_team_status'];
          updated_at: string;
          withdraw_reason: string | null;
          withdrawn_at: string | null;
          withdrawn_by: string | null;
        };
        SetofOptions: {
          from: '*';
          to: 'nl_teams';
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      nl_display_board: {
        Args: { p_token: string };
        Returns: {
          hidden: boolean;
          is_new: boolean;
          moved: number;
          rank: number;
          speed_cp1: number;
          speed_cp2: number;
          speed_cp3: number;
          team_name: string;
          total: number;
        }[];
      };
      nl_display_feed: {
        Args: { p_token: string };
        Returns: {
          at: string;
          line: string;
        }[];
      };
      nl_display_state: { Args: { p_token: string }; Returns: Json };
      nl_dissolve_team: {
        Args: { p_reason?: string; p_team: string };
        Returns: undefined;
      };
      nl_email_content: {
        Args: { p_data: Json; p_template: string };
        Returns: {
          body_html: string;
          subject: string;
        }[];
      };
      nl_enqueue_email: {
        Args: {
          p_data: Json;
          p_key: string;
          p_template: string;
          p_user: string;
        };
        Returns: undefined;
      };
      nl_enqueue_reminders: { Args: never; Returns: undefined };
      nl_event_status: { Args: never; Returns: Json };
      nl_export_data: { Args: { p_kind: string }; Returns: Json };
      nl_feed_lines: {
        Args: { p_until: string };
        Returns: {
          at: string;
          line: string;
        }[];
      };
      nl_finalize_matching: { Args: never; Returns: string };
      nl_finder_list_people: {
        Args: never;
        Returns: {
          background: Database['public']['Enums']['nl_background'];
          full_name: string;
          intro: string;
          university: string;
          user_id: string;
        }[];
      };
      nl_finder_list_teams: {
        Args: never;
        Returns: {
          backgrounds: Database['public']['Enums']['nl_background'][];
          looking_for: string;
          member_count: number;
          name: string;
          team_id: string;
        }[];
      };
      nl_freeze_tick: { Args: never; Returns: boolean };
      nl_html: { Args: { p: string }; Returns: string };
      nl_is_admin: { Args: { p_user?: string }; Returns: boolean };
      nl_is_checkin_staff: { Args: { p_user?: string }; Returns: boolean };
      nl_is_final_locked: { Args: never; Returns: boolean };
      nl_is_judge: { Args: { p_user: string }; Returns: boolean };
      nl_is_staff: { Args: { p_user?: string }; Returns: boolean };
      nl_join_team: { Args: { p_code: string }; Returns: string };
      nl_judge_file_path: {
        Args: { p_submission_id: string; p_which: string };
        Returns: string;
      };
      nl_judge_queue: {
        Args: never;
        Returns: {
          checkpoint_key: Database['public']['Enums']['nl_checkpoint_key'];
          checkpoint_title: string;
          judging_closed: boolean;
          scored: boolean;
          scored_by_other: boolean;
          submission_id: string;
          submitted_at: string;
          team_name: string;
          total: number;
        }[];
      };
      nl_judge_submission: {
        Args: { p_submission_id: string };
        Returns: {
          ai_tools: string;
          checkpoint_key: Database['public']['Enums']['nl_checkpoint_key'];
          checkpoint_title: string;
          demo_url: string;
          description: string;
          file_pages: number;
          has_file: boolean;
          has_flow: boolean;
          judging_closed: boolean;
          not_genuine: boolean;
          not_genuine_note: string;
          points: Json;
          scored_by_other: boolean;
          submission_id: string;
          submitted_at: string;
          team_name: string;
          total: number;
          url_check: Json;
          version_id: string;
        }[];
      };
      nl_leave_team: { Args: { p_as_captain?: boolean }; Returns: undefined };
      nl_lock_own_team_as_captain: {
        Args: never;
        Returns: {
          captain_since: string;
          committed_at: string | null;
          committed_by: string | null;
          created_at: string;
          created_by: string | null;
          id: string;
          invite_code: string;
          is_matched: boolean;
          looking_for: string | null;
          min_size_reached_at: string | null;
          name: string;
          name_key: string;
          no_show_at: string | null;
          no_show_by: string | null;
          no_show_reason: string | null;
          open_to_members: boolean;
          registered_at: string | null;
          registered_via:
            | Database['public']['Enums']['nl_registration_route']
            | null;
          status: Database['public']['Enums']['nl_team_status'];
          updated_at: string;
          withdraw_reason: string | null;
          withdrawn_at: string | null;
          withdrawn_by: string | null;
        };
        SetofOptions: {
          from: '*';
          to: 'nl_teams';
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      nl_match_assign: {
        Args: { p_other: string[]; p_sizes: number[]; p_tech: string[] };
        Returns: {
          group_no: number;
          user_id: string;
        }[];
      };
      nl_match_run_published: { Args: { p_run_id: string }; Returns: boolean };
      nl_match_sizes: { Args: { p_f: number; p_n: number }; Returns: number[] };
      nl_matching_tick: { Args: never; Returns: string };
      nl_member_count: { Args: { p_team: string }; Returns: number };
      nl_my_checkin_code: { Args: never; Returns: string };
      nl_my_match_proposal: {
        Args: never;
        Returns: {
          accept_until: string;
          commitment_text: string;
          group_no: number;
          proposal_id: string;
          status: Database['public']['Enums']['nl_proposal_status'];
          teammates: Json;
        }[];
      };
      nl_my_scores: {
        Args: never;
        Returns: {
          checkpoint_key: Database['public']['Enums']['nl_checkpoint_key'];
          judge_score: number;
          rank: number;
          ranked_teams: number;
          speed_place: number;
          speed_points: number;
          speed_revoked: boolean;
          submitted: boolean;
          total: number;
        }[];
      };
      nl_my_team_is_checked_in: { Args: never; Returns: boolean };
      nl_my_team_requests: {
        Args: never;
        Returns: {
          background: Database['public']['Enums']['nl_background'];
          created_at: string;
          direction: Database['public']['Enums']['nl_request_direction'];
          full_name: string;
          id: string;
          is_mine: boolean;
          message: string;
          status: Database['public']['Enums']['nl_request_status'];
          team_id: string;
          team_name: string;
          university: string;
          user_id: string;
        }[];
      };
      nl_new_checkin_code: { Args: never; Returns: string };
      nl_new_invite_code: { Args: never; Returns: string };
      nl_normalise_checkin_code: { Args: { p_code: string }; Returns: string };
      nl_public_board_state: { Args: never; Returns: Json };
      nl_raise: {
        Args: { p_code: string; p_detail?: string };
        Returns: undefined;
      };
      nl_redeem_login_code: { Args: { p_code: string }; Returns: string };
      nl_regenerate_invite_code: { Args: never; Returns: string };
      nl_registered_count: { Args: never; Returns: number };
      nl_registration_status: {
        Args: never;
        Returns: {
          closes_at: string;
          max_teams: number;
          opens_at: string;
          registered: number;
          state: string;
        }[];
      };
      nl_release_login_code: { Args: { p_code: string }; Returns: undefined };
      nl_remove_member: { Args: { p_user_id: string }; Returns: undefined };
      nl_require_admin: { Args: never; Returns: string };
      nl_require_checkin_staff: { Args: never; Returns: string };
      nl_require_checkpoint_open: {
        Args: { p_key: Database['public']['Enums']['nl_checkpoint_key'] };
        Returns: {
          closes_at: string;
          judging_closed_at: string | null;
          key: Database['public']['Enums']['nl_checkpoint_key'];
          max_score: number;
          opens_at: string;
          title: string;
          updated_at: string;
        };
        SetofOptions: {
          from: '*';
          to: 'nl_checkpoints';
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      nl_require_finder_open: { Args: never; Returns: undefined };
      nl_require_judging_open: {
        Args: { p_key: Database['public']['Enums']['nl_checkpoint_key'] };
        Returns: {
          closes_at: string;
          judging_closed_at: string | null;
          key: Database['public']['Enums']['nl_checkpoint_key'];
          max_score: number;
          opens_at: string;
          title: string;
          updated_at: string;
        };
        SetofOptions: {
          from: '*';
          to: 'nl_checkpoints';
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      nl_require_participant: { Args: never; Returns: string };
      nl_require_reason: { Args: { p_reason: string }; Returns: string };
      nl_require_registration_open: { Args: never; Returns: undefined };
      nl_require_submitting_team: {
        Args: { p_user: string };
        Returns: {
          captain_since: string;
          committed_at: string | null;
          committed_by: string | null;
          created_at: string;
          created_by: string | null;
          id: string;
          invite_code: string;
          is_matched: boolean;
          looking_for: string | null;
          min_size_reached_at: string | null;
          name: string;
          name_key: string;
          no_show_at: string | null;
          no_show_by: string | null;
          no_show_reason: string | null;
          open_to_members: boolean;
          registered_at: string | null;
          registered_via:
            | Database['public']['Enums']['nl_registration_route']
            | null;
          status: Database['public']['Enums']['nl_team_status'];
          updated_at: string;
          withdraw_reason: string | null;
          withdrawn_at: string | null;
          withdrawn_by: string | null;
        };
        SetofOptions: {
          from: '*';
          to: 'nl_teams';
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      nl_require_user: { Args: never; Returns: string };
      nl_respond_match_proposal: {
        Args: {
          p_accept: boolean;
          p_commitment: boolean;
          p_proposal_id: string;
        };
        Returns: {
          commitment_accepted_at: string | null;
          group_no: number;
          id: string;
          responded_at: string | null;
          run_id: string;
          status: Database['public']['Enums']['nl_proposal_status'];
          user_id: string;
        };
        SetofOptions: {
          from: '*';
          to: 'nl_match_proposals';
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      nl_respond_team_request: {
        Args: { p_accept: boolean; p_request_id: string };
        Returns: {
          created_at: string;
          created_by: string;
          direction: Database['public']['Enums']['nl_request_direction'];
          id: string;
          message: string | null;
          responded_at: string | null;
          responded_by: string | null;
          status: Database['public']['Enums']['nl_request_status'];
          team_id: string;
          user_id: string;
        };
        SetofOptions: {
          from: '*';
          to: 'nl_team_requests';
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      nl_reveal_order: {
        Args: never;
        Returns: {
          pos: number;
          team_id: string;
        }[];
      };
      nl_reveal_steps: { Args: never; Returns: number };
      nl_save_finder_card: {
        Args: { p_intro: string; p_published: boolean };
        Returns: {
          intro: string;
          is_published: boolean;
          updated_at: string;
          user_id: string;
        };
        SetofOptions: {
          from: '*';
          to: 'nl_finder_cards';
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      nl_save_score: {
        Args: {
          p_not_genuine?: boolean;
          p_note?: string;
          p_points: Json;
          p_submission_id: string;
        };
        Returns: {
          judge_id: string;
          not_genuine: boolean;
          not_genuine_note: string | null;
          points: Json;
          scored_at: string;
          submission_id: string;
          total: number;
          updated_at: string;
        };
        SetofOptions: {
          from: '*';
          to: 'nl_scores';
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      nl_scores_hidden: { Args: never; Returns: boolean };
      nl_send_due_emails: { Args: never; Returns: number };
      nl_send_team_request: {
        Args: { p_message?: string; p_team_id?: string; p_user_id?: string };
        Returns: {
          created_at: string;
          created_by: string;
          direction: Database['public']['Enums']['nl_request_direction'];
          id: string;
          message: string | null;
          responded_at: string | null;
          responded_by: string | null;
          status: Database['public']['Enums']['nl_request_status'];
          team_id: string;
          user_id: string;
        };
        SetofOptions: {
          from: '*';
          to: 'nl_team_requests';
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      nl_set_team_openness: {
        Args: { p_looking_for: string; p_open: boolean };
        Returns: undefined;
      };
      nl_sign_in_settle: {
        Args: { p_email: string; p_signed_in: boolean };
        Returns: undefined;
      };
      nl_sign_in_try: { Args: { p_email: string }; Returns: boolean };
      nl_snapshot_tick: { Args: never; Returns: undefined };
      nl_submission_judge: { Args: { p_submission: string }; Returns: string };
      nl_submission_prepare: {
        Args: { p_key: Database['public']['Enums']['nl_checkpoint_key'] };
        Returns: string;
      };
      nl_submit_checkpoint: {
        Args: {
          p_ai_tools: string;
          p_demo_url: string;
          p_description: string;
          p_file_pages: number;
          p_file_path: string;
          p_file_size: number;
          p_flow_path: string;
          p_flow_size: number;
          p_key: Database['public']['Enums']['nl_checkpoint_key'];
          p_url_check: Json;
          p_user: string;
        };
        Returns: {
          ai_tools: string | null;
          demo_url: string | null;
          description: string | null;
          file_pages: number | null;
          file_path: string | null;
          file_size: number | null;
          flow_path: string | null;
          flow_size: number | null;
          id: string;
          seq: number;
          speed_eligible: boolean;
          submission_id: string;
          submitted_at: string;
          submitted_by: string;
          url_check: Json | null;
          version_no: number;
        };
        SetofOptions: {
          from: '*';
          to: 'nl_submission_versions';
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      nl_take_snapshot: {
        Args: { p_base: string; p_source_at: string };
        Returns: undefined;
      };
      nl_team_id_of: { Args: { p_user: string }; Returns: string };
      nl_team_is_checked_in: { Args: { p_team: string }; Returns: boolean };
      nl_team_name_key: { Args: { p_name: string }; Returns: string };
      nl_team_numbers: {
        Args: never;
        Returns: {
          team_id: string;
          team_no: number;
        }[];
      };
      nl_team_roster: {
        Args: { p_team_id: string };
        Returns: {
          background: Database['public']['Enums']['nl_background'];
          full_name: string;
          joined_at: string;
          member_role: Database['public']['Enums']['nl_member_role'];
          university: string;
          user_id: string;
        }[];
      };
      nl_tick: { Args: { p_topic: string }; Returns: undefined };
      nl_track_ranks: { Args: never; Returns: undefined };
      nl_transfer_captain: { Args: { p_user_id: string }; Returns: undefined };
      nl_upsert_profile: {
        Args: {
          p_background: Database['public']['Enums']['nl_background'];
          p_consent: boolean;
          p_full_name: string;
          p_is_adult: boolean;
          p_is_undergrad: boolean;
          p_student_id: string;
          p_university: string;
          p_university_is_other: boolean;
        };
        Returns: {
          background: Database['public']['Enums']['nl_background'];
          consent_at: string;
          consent_version: string;
          created_at: string;
          email: string;
          full_name: string;
          is_adult_confirmed: boolean;
          is_undergrad_confirmed: boolean;
          student_id: string;
          university: string;
          university_is_other: boolean;
          updated_at: string;
          user_id: string;
        };
        SetofOptions: {
          from: '*';
          to: 'nl_profiles';
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      nl_validate_profile: {
        Args: {
          p_background: Database['public']['Enums']['nl_background'];
          p_full_name: string;
          p_student_id: string;
          p_university: string;
          p_university_is_other: boolean;
        };
        Returns: {
          full_name: string;
          student_id: string;
          university: string;
        }[];
      };
      nl_vn_time: { Args: { p_at: string }; Returns: string };
      nl_withdraw_team: {
        Args: { p_reason: string };
        Returns: {
          captain_since: string;
          committed_at: string | null;
          committed_by: string | null;
          created_at: string;
          created_by: string | null;
          id: string;
          invite_code: string;
          is_matched: boolean;
          looking_for: string | null;
          min_size_reached_at: string | null;
          name: string;
          name_key: string;
          no_show_at: string | null;
          no_show_by: string | null;
          no_show_reason: string | null;
          open_to_members: boolean;
          registered_at: string | null;
          registered_via:
            | Database['public']['Enums']['nl_registration_route']
            | null;
          status: Database['public']['Enums']['nl_team_status'];
          updated_at: string;
          withdraw_reason: string | null;
          withdrawn_at: string | null;
          withdrawn_by: string | null;
        };
        SetofOptions: {
          from: '*';
          to: 'nl_teams';
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      nl_word_count: { Args: { p_text: string }; Returns: number };
    };
    Enums: {
      nl_background: 'tech' | 'business' | 'design' | 'other';
      nl_checkpoint_key: 'cp1' | 'cp2' | 'cp3';
      nl_join_source:
        | 'create'
        | 'code'
        | 'request'
        | 'invite'
        | 'matching'
        | 'admin';
      nl_match_run_status: 'draft' | 'published' | 'discarded';
      nl_member_role: 'captain' | 'member';
      nl_proposal_status: 'proposed' | 'accepted' | 'declined' | 'expired';
      nl_registration_route: 'commit' | 'auto_at_close' | 'matching';
      nl_request_direction: 'user_to_team' | 'team_to_user';
      nl_request_status: 'pending' | 'accepted' | 'declined' | 'cancelled';
      nl_staff_role: 'admin' | 'judge' | 'checkin';
      nl_team_status:
        | 'forming'
        | 'registered'
        | 'withdrawn'
        | 'disqualified'
        | 'not_participating'
        | 'no_show';
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>;

type DefaultSchema = DatabaseWithoutInternals[Extract<
  keyof Database,
  'public'
>];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema['Tables'] & DefaultSchema['Views'])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Views'])
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Views'])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema['Tables'] &
        DefaultSchema['Views'])
    ? (DefaultSchema['Tables'] &
        DefaultSchema['Views'])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema['Tables']
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables']
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables']
    ? DefaultSchema['Tables'][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema['Tables']
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables']
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables']
    ? DefaultSchema['Tables'][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema['Enums']
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions['schema']]['Enums']
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions['schema']]['Enums'][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema['Enums']
    ? DefaultSchema['Enums'][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema['CompositeTypes']
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions['schema']]['CompositeTypes']
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions['schema']]['CompositeTypes'][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema['CompositeTypes']
    ? DefaultSchema['CompositeTypes'][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  public: {
    Enums: {
      nl_background: ['tech', 'business', 'design', 'other'],
      nl_checkpoint_key: ['cp1', 'cp2', 'cp3'],
      nl_join_source: [
        'create',
        'code',
        'request',
        'invite',
        'matching',
        'admin',
      ],
      nl_match_run_status: ['draft', 'published', 'discarded'],
      nl_member_role: ['captain', 'member'],
      nl_proposal_status: ['proposed', 'accepted', 'declined', 'expired'],
      nl_registration_route: ['commit', 'auto_at_close', 'matching'],
      nl_request_direction: ['user_to_team', 'team_to_user'],
      nl_request_status: ['pending', 'accepted', 'declined', 'cancelled'],
      nl_staff_role: ['admin', 'judge', 'checkin'],
      nl_team_status: [
        'forming',
        'registered',
        'withdrawn',
        'disqualified',
        'not_participating',
        'no_show',
      ],
    },
  },
} as const;
